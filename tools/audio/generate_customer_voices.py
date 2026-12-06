"""Render missing campaign arrival lines. Uses ELEVENLABS_API_KEY or a hidden prompt.
Existing MP3s are reused to avoid spending credits twice. Run from the repo root.
"""
from getpass import getpass
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError
import json
import os
import subprocess

VOICE = '49GHemjSs7Dp4fi77m6O'  # Yu: natural, energetic adult female, Hong Kong English
MODEL = 'eleven_flash_v2_5'
ROOT = Path(__file__).resolve().parents[2]
DEST = ROOT / 'assets/audio/customers'

def main():
    key = os.environ.get('ELEVENLABS_API_KEY') or getpass('ElevenLabs key: ')
    def api(path, payload=None):
        req = Request('https://api.elevenlabs.io/v1/' + path,
                      data=None if payload is None else json.dumps(payload).encode(),
                      headers={'xi-api-key': key, 'Content-Type': 'application/json'})
        try:
            with urlopen(req, timeout=60) as response:
                return response.read(), response.headers
        except HTTPError as error:
            raise RuntimeError(f'ElevenLabs {error.code}: {error.read().decode().replace(key, "[redacted]")}') from None
    code = "import {DAYS} from './src/customers/campaign.js'; console.log(JSON.stringify(DAYS.flatMap((d,i)=>d.customers.filter(c=>c.dialogue).map((c,j)=>({file:`day-${i}-${j+1}.mp3`,text:c.dialogue,name:c.name})))));"
    lines = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', code], cwd=ROOT))
    DEST.mkdir(parents=True, exist_ok=True)
    before = json.loads(api('user/subscription')[0])
    print('Quota before:', before.get('character_count'), '/', before.get('character_limit'), flush=True)
    for line in lines:
        path = DEST / line['file']
        if not path.exists():
            raw, headers = api(f'text-to-speech/{VOICE}?output_format=mp3_44100_128', {
                'text': line['text'], 'model_id': MODEL,
                'language_code': 'en',
                'voice_settings': {'stability': .48, 'similarity_boost': .75, 'speed': 1.04},
            })
            if not headers.get_content_type().startswith('audio/') or len(raw) < 1000:
                raise RuntimeError('Expected MP3 audio; no file written')
            path.write_bytes(raw)
            print('Rendered', line['file'], line['name'], flush=True)
        else:
            print('Reusing', line['file'], flush=True)
        line['duration'] = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', str(path)]))
    manifest = {'voiceId': VOICE, 'voice': 'Yu — Natural & Energetic Asian Female', 'model': MODEL, 'lines': lines}
    (DEST / 'manifest.js').write_text('// Prerendered ElevenLabs arrival dialogue. Regenerate with tools/audio/generate_customer_voices.py.\nexport default ' + json.dumps(manifest, ensure_ascii=False, indent=2) + ';\n')
    after = json.loads(api('user/subscription')[0])
    print('Quota after:', after.get('character_count'), '/', after.get('character_limit'), flush=True)

if __name__ == '__main__':
    main()
