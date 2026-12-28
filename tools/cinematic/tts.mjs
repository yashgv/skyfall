// The game's spoken callouts, recorded offline. In the game they go through the browser's speechSynthesis (the system
// default voice, rate 1.05, or 1.15 when urgent, pitch 0.85), which cannot be captured; here the same Windows voice
// renders them through SAPI with the same prosody, then a flight-deck speaker band-pass. Cached by text.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

export function tts(text, { urgent = false, dir = 'D:/skyfall-trailer/tts', voice = '' } = {}) {
  fs.mkdirSync(dir, { recursive: true });
  const key = crypto.createHash('sha1').update(JSON.stringify([text, urgent, voice])).digest('hex').slice(0, 12);
  const out = path.join(dir, key + '.wav'); if (fs.existsSync(out)) return out;
  const raw = path.join(dir, key + '.raw.wav'), ps = path.join(dir, key + '.ps1');
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US"><prosody rate="${urgent ? '115%' : '105%'}" pitch="-15%">${esc(text)}</prosody></speak>`;
  fs.writeFileSync(ps, [
    'Add-Type -AssemblyName System.Speech',
    '$s = New-Object System.Speech.Synthesis.SpeechSynthesizer',
    voice ? `$s.SelectVoice('${voice.replace(/'/g, '')}')` : '',
    `$s.SetOutputToWaveFile('${raw.replace(/'/g, "''")}')`,
    `$s.SpeakSsml('${ssml.replace(/'/g, "''")}')`,
    '$s.Dispose()'].join('\r\n'));
  execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ps], { stdio: 'ignore' });
  // flight-deck speaker: band-limited, a little compressed, trimmed of leading silence
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-af',
    'silenceremove=start_periods=1:start_threshold=-50dB,highpass=f=320,lowpass=f=3600,acompressor=threshold=-18dB:ratio=3:attack=5:release=80,aresample=48000',
    '-ac', '2', '-c:a', 'pcm_f32le', out]);
  fs.rmSync(raw, { force: true }); fs.rmSync(ps, { force: true });
  return out;
}
