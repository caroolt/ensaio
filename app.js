'use strict';

const byId = (id) => document.getElementById(id);
const script = byId('script');
const speed = byId('speed');
const position = byId('position');
const stage = byId('stage');
const camera = byId('camera');
const playback = byId('playback');
const prompter = byId('prompter');
const grip = byId('grip');
const reading = byId('reading');
const status = byId('status');
const download = byId('download');
const open = byId('open');
const flip = byId('flip');
const again = byId('again');
const pause = byId('pause');
const liveSpeed = byId('liveSpeed');
const liveSettings = byId('liveSettings');
const settingsToggle = byId('settingsToggle');

let mode = 'setup';
let stream;
let facing = 'user';
let placement = 50;
let recording;
let clip;
let clipUrl;

function updateSetup() {
  const total = script.value.trim().split(/\s+/).filter(Boolean).length;
  byId('demoText').textContent = total ? script.value.trim() : 'Grave no seu ritmo.';
  byId('count').textContent = total + (total === 1 ? ' palavra' : ' palavras');
  byId('clear').hidden = !total;
  byId('example').hidden = !!total;
  const speedLabel = speed.value + ' px/s';
  byId('speedValue').textContent = speedLabel;
  byId('liveSpeedValue').textContent = speedLabel;
  liveSpeed.value = speed.value;
  try {
    localStorage.setItem('ensaio.settings', JSON.stringify({
      script: script.value, speed: speed.value, position: placement,
    }));
  } catch {}
}

function moveText(value) {
  placement = Math.max(0, Math.min(100, value));
  if (prompter.hidden) return;
  const height = stage.clientHeight;
  const half = prompter.offsetHeight / 2;
  const headerBottom = byId('back').closest('.stage-header').offsetHeight + 16;
  const dockEdge = (liveSettings.hidden ? byId('dock').offsetTop + 18 : liveSettings.getBoundingClientRect().top - stage.getBoundingClientRect().top) - 6;
  const min = Math.min(height / 2, headerBottom + half);
  const max = Math.max(min, dockEdge - half);
  const center = Math.max(min, Math.min(max, height * placement / 100));
  prompter.style.top = center + 'px';
}

try {
  const saved = JSON.parse(localStorage.getItem('ensaio.settings') || '{}');
  script.value = saved.script || '';
  speed.value = saved.speed || '35';
  placement = Number(saved.position) || 50;
} catch {}
position.value = ['20', '50', '75'].includes(String(placement)) ? String(placement) : 'custom';
updateSetup();
script.addEventListener('input', updateSetup);
speed.addEventListener('input', updateSetup);
liveSpeed.addEventListener('input', () => {
  speed.value = liveSpeed.value;
  updateSetup();
});
settingsToggle.onclick = () => {
  liveSettings.hidden = !liveSettings.hidden;
  settingsToggle.setAttribute('aria-expanded', String(!liveSettings.hidden));
  moveText(placement);
};
position.addEventListener('change', () => {
  moveText(Number(position.value));
  updateSetup();
});
byId('clear').onclick = () => {
  script.value = '';
  updateSetup();
  script.focus();
};
byId('example').onclick = () => {
  script.value = 'Quer gravar um vídeo sem decorar o roteiro?\n\nCole seu texto aqui e escolha a velocidade da leitura. Você pode arrastar a caixa para deixar o texto mais perto da câmera.\n\nQuando terminar, assista à gravação e salve o vídeo no celular.';
  updateSetup();
  script.focus();
};

function show(next, message = '') {
  mode = next;
  document.body.dataset.mode = next;
  byId('back').hidden = next !== 'ready';
  byId('previewLabel').hidden = next !== 'setup';
  byId('dock').hidden = next === 'review' || next === 'finishing';
  liveSettings.hidden = true;
  settingsToggle.setAttribute('aria-expanded', 'false');
  const live = next === 'ready' || next === 'recording' || next === 'finishing';
  document.body.classList.toggle('session', next !== 'setup');
  byId('setup').hidden = next !== 'setup';
  byId('placeholder').hidden = next !== 'setup';
  open.hidden = next !== 'setup';
  camera.hidden = !live;
  prompter.hidden = !live || !script.value.trim() || next === 'finishing';
  byId('live').hidden = next !== 'recording';
  byId('readyActions').hidden = next !== 'ready';
  byId('recordActions').hidden = next !== 'recording';
  byId('reviewActions').hidden = next !== 'review';
  playback.hidden = next !== 'review';
  status.textContent = message;
  if (next === 'recording') moveText(placement);
  if (next === 'ready') {
    reading.textContent = script.value.trim();
    reading.scrollTop = 0;
    moveText(placement);
    window.scrollTo(0, 0);
  }
}

function releaseCamera() {
  const oldStream = stream;
  stream = undefined;
  oldStream?.getTracks().forEach((track) => track.stop());
  camera.srcObject = null;
}

function cameraError(error) {
  const messages = {
    NotAllowedError: 'Permita o uso da câmera e do microfone nas configurações do navegador.',
    NotFoundError: 'O navegador não encontrou uma câmera e um microfone.',
    NotReadableError: 'A câmera ou o microfone estão ocupados. Feche outros apps e tente de novo.',
  };
  return messages[error.name] || 'Não foi possível abrir a câmera. Tente novamente.';
}

async function startCamera(nextFacing) {
  releaseCamera();
  stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: nextFacing }, width: { ideal: 1280 }, height: { ideal: 1280 } },
    audio: true,
  });
  const videoTrack = stream.getVideoTracks()[0];
  const actualFacing = videoTrack.getSettings().facingMode;
  facing = actualFacing || nextFacing;
  camera.classList.toggle('mirror', facing === 'user');
  camera.srcObject = stream;
  await camera.play();
  const current = stream;
  for (const track of current.getTracks()) {
    track.addEventListener('ended', () => {
      if (stream !== current) return;
      if (mode === 'recording') finishRecording('A câmera ou o microfone foi interrompido.');
      else if (mode === 'ready') {
        releaseCamera();
        show('setup', 'A câmera foi desconectada. Ative novamente para continuar.');
      }
    });
  }
}

async function activate(button, nextFacing) {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder ||
      !HTMLCanvasElement.prototype.captureStream) {
    status.textContent = 'Abra este link HTTPS no Safari ou no Chrome para usar a câmera.';
    return;
  }
  button.disabled = true;
  byId('record').disabled = true;
  byId('back').disabled = true;
  status.textContent = 'Abrindo câmera…';
  try {
    await startCamera(nextFacing);
    show('ready');
    clearClip();
  } catch (error) {
    releaseCamera();
    show(mode === 'review' ? 'review' : 'setup', cameraError(error));
  } finally {
    button.disabled = false;
    byId('record').disabled = false;
    byId('back').disabled = false;
  }
}

open.onclick = () => activate(open, facing);
flip.onclick = () => activate(flip, facing === 'user' ? 'environment' : 'user');
again.onclick = () => activate(again, facing);
byId('back').onclick = () => {
  releaseCamera();
  position.value = ['20', '50', '75'].includes(String(placement)) ? String(placement) : 'custom';
  show('setup');
};

function setCustomPosition(value) {
  moveText(value);
  position.value = 'custom';
  updateSetup();
}

let dragOffset = 0;
grip.addEventListener('pointerdown', (event) => {
  const bounds = prompter.getBoundingClientRect();
  dragOffset = bounds.top + bounds.height / 2 - event.clientY;
  grip.setPointerCapture(event.pointerId);
});
grip.addEventListener('pointermove', (event) => {
  if (!grip.hasPointerCapture(event.pointerId)) return;
  const bounds = stage.getBoundingClientRect();
  setCustomPosition((event.clientY - bounds.top + dragOffset) / bounds.height * 100);
});
grip.addEventListener('keydown', (event) => {
  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
  event.preventDefault();
  setCustomPosition(placement + (event.key === 'ArrowUp' ? -3 : 3));
});
window.addEventListener('resize', () => {
  if (!prompter.hidden) moveText(placement);
});

function drawCamera(context) {
  const { videoWidth, videoHeight } = camera;
  if (!videoWidth || !videoHeight) return;
  const { width, height } = context.canvas;
  const scale = Math.max(width / videoWidth, height / videoHeight);
  const cropWidth = width / scale;
  const cropHeight = height / scale;
  context.drawImage(camera, (videoWidth - cropWidth) / 2, (videoHeight - cropHeight) / 2,
    cropWidth, cropHeight, 0, 0, width, height);
}

function startRecording() {
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 1280;
  const context = canvas.getContext('2d', { alpha: false });
  if (!context || !camera.videoWidth) {
    status.textContent = 'A imagem da câmera ainda não está pronta. Tente novamente.';
    return;
  }
  drawCamera(context);
  const canvasStream = canvas.captureStream(30);
  const media = new MediaStream([...canvasStream.getVideoTracks(), ...stream.getAudioTracks()]);
  const mimeType = [
    'video/mp4;codecs=avc1.42001f,mp4a.40.2', 'video/mp4',
    'video/webm;codecs=vp8,opus', 'video/webm',
  ].find((type) => MediaRecorder.isTypeSupported(type));
  try {
    const recorder = new MediaRecorder(media, { mimeType, videoBitsPerSecond: 4_000_000 });
    const take = { recorder, canvasStream, chunks: [], start: performance.now(), offset: 0 };
    recorder.ondataavailable = ({ data }) => {
      if (data.size) take.chunks.push(data);
    };
    recorder.onstop = () => showClip(take);
    recorder.onerror = () => finishRecording('A gravação foi interrompida pelo navegador.');
    recorder.start(250);
    recording = take;
    reading.scrollTop = 0;
    byId('timer').value = '00:00';
    pause.hidden = !script.value.trim();
    pause.textContent = 'Pausar texto';
    show('recording');
    let last = take.start;
    const frame = (time) => {
      drawCamera(context);
      if (!take.paused) {
        take.offset = Math.min(take.offset + Math.min(60, time - last) * Number(speed.value) / 1000,
          Math.max(0, reading.scrollHeight - reading.clientHeight));
        reading.scrollTop = take.offset;
      }
      last = time;
      const seconds = Math.floor((time - take.start) / 1000);
      byId('timer').value = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' +
        String(seconds % 60).padStart(2, '0');
      take.frame = requestAnimationFrame(frame);
    };
    take.frame = requestAnimationFrame(frame);
  } catch {
    canvasStream.getTracks().forEach((track) => track.stop());
    status.textContent = 'Este navegador não conseguiu iniciar a gravação.';
  }
}

function finishRecording(message = '') {
  if (mode !== 'recording') return;
  recording.message = message;
  cancelAnimationFrame(recording.frame);
  show('finishing', message || 'Preparando o vídeo…');
  if (recording.recorder.state !== 'inactive') recording.recorder.stop();
}

function clearClip() {
  playback.pause();
  playback.removeAttribute('src');
  playback.load();
  if (clipUrl) URL.revokeObjectURL(clipUrl);
  clip = undefined;
  clipUrl = undefined;
}

function showClip(take) {
  cancelAnimationFrame(take.frame);
  take.canvasStream.getTracks().forEach((track) => track.stop());
  releaseCamera();
  recording = undefined;
  clearClip();
  if (!take.chunks.length) {
    show('setup', take.message || 'Nenhum vídeo foi gerado. Tente gravar novamente.');
    return;
  }
  const type = (take.chunks[0].type || take.recorder.mimeType).split(';')[0];
  const extension = type === 'video/mp4' ? 'mp4' : 'webm';
  const filename = 'ensaio-' + new Date().toISOString().replace(/[:.]/g, '-') + '.' + extension;
  clip = new File(take.chunks, filename, { type });
  clipUrl = URL.createObjectURL(clip);
  playback.src = clipUrl;
  download.href = clipUrl;
  download.download = filename;
  show('review', take.message);
}

byId('record').onclick = startRecording;
byId('stop').onclick = () => finishRecording();
pause.onclick = () => {
  recording.paused = !recording.paused;
  if (!recording.paused) recording.offset = reading.scrollTop;
  pause.textContent = recording.paused ? 'Retomar texto' : 'Pausar texto';
};
byId('save').onclick = async () => {
  try {
    if (navigator.canShare?.({ files: [clip] })) {
      await navigator.share({ files: [clip] });
    } else {
      download.click();
    }
  } catch (error) {
    if (error.name !== 'AbortError') download.click();
  }
};

show('setup');
navigator.serviceWorker?.register('./sw.js').catch(() => {});
