import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseAudioHookMessage,
  createAudioHookOpenedResponse,
  createAudioHookPong,
  createAudioHookDisconnect,
  buildGenesysByocSipConfig,
  createGenesysAudioHookSession
} from '../src/index.mjs';

test('parseAudioHookMessage parses JSON control and binary audio frames', () => {
  const audio = parseAudioHookMessage(Buffer.from([0xff, 0x7f, 0x80]));
  assert.equal(audio.kind, 'audio');
  assert.equal(audio.format, 'PCMU');
  assert.equal(audio.payload.length, 3);

  const open = parseAudioHookMessage(JSON.stringify({ type: 'open', id: 'sess-1', seq: 1, parameters: { conversationId: 'conv-1' } }));
  assert.equal(open.kind, 'control');
  assert.equal(open.type, 'open');
  assert.equal(open.id, 'sess-1');

  assert.throws(() => parseAudioHookMessage('not-json'), /Invalid AudioHook JSON/);
  assert.throws(() => parseAudioHookMessage(JSON.stringify({ id: 'x' })), /missing required/);
});

test('AudioHook control frame builders produce valid protocol v2 payloads', () => {
  const opened = createAudioHookOpenedResponse({ id: 'sess-1', seq: 1, clientseq: 1 });
  assert.equal(opened.version, '2');
  assert.equal(opened.type, 'opened');
  assert.equal(opened.parameters.media[0].format, 'PCMU');

  const pong = createAudioHookPong({ id: 'sess-1', seq: 2, clientseq: 2 });
  assert.equal(pong.type, 'pong');

  const disc = createAudioHookDisconnect({ id: 'sess-1', seq: 3, clientseq: 3, reason: 'completed', outputVariables: { intent: 'billing' } });
  assert.equal(disc.type, 'disconnect');
  assert.equal(disc.parameters.outputVariables.intent, 'billing');
});

test('buildGenesysByocSipConfig creates BYOC trunk config', () => {
  const cfg = buildGenesysByocSipConfig({
    trunkName: 'Giggy-BYOC',
    region: 'eu-west-1',
    terminationUri: 'sip:giggy.example.com:5061;transport=tls'
  });
  assert.equal(cfg.provider, 'genesys-cloud');
  assert.equal(cfg.media.giggyOutputFormat, 'ulaw_8000');
});

test('createGenesysAudioHookSession handles open, audio, ping, speak, and close lifecycle', async () => {
  const sentJson = [];
  const sentBinary = [];
  let sttStarted = null;
  const sttAudioChunks = [];

  const mockFetch = async () => new Response(new Uint8Array([0xff, 0xfe, 0xfd, 0xfc]), { status: 200 });

  const session = createGenesysAudioHookSession({
    apiKey: 'test_key',
    voiceId: 'voice_1',
    sendJson: (msg) => sentJson.push(msg),
    sendBinary: (buf) => sentBinary.push(buf),
    onSttStart: (info) => { sttStarted = info; },
    onSttAudio: (pcm) => { sttAudioChunks.push(pcm); },
    fetchImpl: mockFetch
  });

  await session.handleMessage(JSON.stringify({
    type: 'open',
    id: 'sess-42',
    seq: 1,
    parameters: { conversationId: 'conv-42', media: [{ type: 'audio', format: 'PCMU', rate: 8000, channels: ['external'] }] }
  }));

  assert.equal(session.sessionId, 'sess-42');
  assert.equal(session.conversationId, 'conv-42');
  assert.equal(sentJson[0].type, 'opened');
  assert.equal(sttStarted.startMessage.metadata.provider, 'genesys-audiohook');

  await session.handleMessage(Buffer.alloc(160, 0xff));
  assert.equal(sttAudioChunks.length, 1);
  // 160 mulaw samples @ 8kHz -> 160 PCM16 samples -> resampled to 16kHz (~320 samples * 2 bytes = 640 bytes)
  assert.equal(sttAudioChunks[0].length, 640);

  await session.handleMessage(JSON.stringify({ type: 'ping', id: 'sess-42', seq: 2 }));
  assert.equal(sentJson[1].type, 'pong');

  const spoke = await session.speak('Hello from Giggy');
  assert.equal(spoke.totalBytes, 4);
  assert.equal(sentBinary.length, 1);

  await session.handleMessage(JSON.stringify({ type: 'close', id: 'sess-42', seq: 3, parameters: { reason: 'end' } }));
  assert.equal(session.isClosed, true);
  assert.equal(sentJson[2].type, 'closed');
});
