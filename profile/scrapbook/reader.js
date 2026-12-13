export function cameraGestures(turn, status) {
  // Compare small grayscale frames locally and follow the horizontal center of motion.
  const video = document.createElement('video');
  video.playsInline = true;
  video.muted = true;
  const canvas = document.createElement('canvas');
  canvas.width = 80; canvas.height = 48;
  const ctx = canvas.getContext('2d', {willReadFrequently:true});
  let enabled = false, session = 0, stream, interval;
  function stop(message = '') {
    session++;
    enabled = false;
    clearInterval(interval);
    stream?.getTracks().forEach(track => track.stop());
    stream = video.srcObject = null;
    
    status.textContent = message;
  }
  async function toggle() {
    if (enabled) { stop(); return; }
    const token = ++session;
    enabled = true;
    try {
      const media = await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:320,height:180,frameRate:15}});
      if (token !== session) { media.getTracks().forEach(track => track.stop()); return; }
      stream = video.srcObject = media;
      stream.getVideoTracks()[0].onended = () => stop('Camera disconnected.');
      await video.play();
      if (token !== session) return;
      
      status.textContent = 'Sweep right to left for next, or left to right for back.';
      let previous, anchor, began = 0, cooldown = 0;
      interval = setInterval(() => {
        if (video.readyState < 2) return;
        ctx.drawImage(video,0,0,80,48);
        const pixels = ctx.getImageData(0,0,80,48).data;
        let weight = 0, sum = 0;
        if (previous) for (let i=0;i<pixels.length;i+=4) {
          if (Math.abs(pixels[i+1]-previous[i+1]) < 24) continue;
          sum += (i/4)%80; weight++;
        }
        previous = pixels;
        const now = performance.now();
        if (now < cooldown || weight < 18 || weight > 1300) { anchor = undefined; return; }
        const x = sum/weight;
        if (anchor === undefined || now-began > 850) { anchor=x; began=now; }
        // The front camera's raw image is opposite the visitor's mirrored view.
        if (Math.abs(x-anchor)>19 && now-began>=100) {
          turn(x>anchor ? 1 : -1); cooldown=now+650; anchor=undefined;
        }
      },66);
    } catch (error) {
      if (token === session) stop(error.name === 'NotAllowedError' ? 'Camera access declined. Swipe to turn pages.' : 'Camera unavailable. Swipe to turn pages.');
    }
  };
  addEventListener('pagehide', () => stop());
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  return {toggle, stop};
}
