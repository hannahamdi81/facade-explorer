/* =========================================================
   MICROPHONE (G2): people's voices in Snap videos.
   OFF until the visitor taps the mic button. It goes ONLY into the video, never to the speaker.
   closeMic() really stops it (the phone's mic light goes off).
   ========================================================= */
import { sound } from "./sound.js";

let stream = null, source = null, ask = 0;
// iPhone: "playback" plays also with the silent switch on, but the mic only works in "play-and-record"
const session = (type) => { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch (e) { /* not supported */ } };

export const micOn = () => !!stream && stream.getAudioTracks().some((t) => t.readyState === "live");

/* → true (on) or false (refused, no mic, or closed while the phone was asking). onLost = the phone took the mic away */
export async function openMic(onLost) {
  const me = ++ask;
  const c = sound.context;
  if (!c || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return false;
  session("play-and-record");
  let s = null;
  try {
    // no echo filter: the speaker is silent while the mic records, and the filter makes voices thin and the phone quiet
    s = await navigator.mediaDevices.getUserMedia({ video: false, audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    if (me !== ask) { s.getTracks().forEach((t) => t.stop()); return false; }      // Snap was closed meanwhile
    source = c.createMediaStreamSource(s); source.connect(sound.record);
    stream = s;
    s.getAudioTracks()[0].addEventListener("ended", () => { if (stream === s) { closeMic(); onLost && onLost(); } });
    if (c.state !== "running") c.resume().catch(() => {});
    return true;
  } catch (e) {
    console.warn("Microphone not available", e);
    if (s) s.getTracks().forEach((t) => t.stop());
    if (me === ask) { source = null; session("playback"); }
    return false;
  }
}
export function closeMic() {
  ask++;
  if (source) source.disconnect();
  if (stream) stream.getTracks().forEach((t) => t.stop());
  source = stream = null;
  session("playback");
}
