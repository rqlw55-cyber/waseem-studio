// Fits a picture into a box. All numbers are resolution independent: box = [x, y, w, h] in fractions of the frame, x and y
// measured from its centre. o: fit 'cover'|'contain', zoom ≥ 1, px and py −1..1 choose the visible part.
import { clamp } from '../../src/util.js';
export function boxed(m, box, o, W, H) { // cropped to the box
  const mw = m.w || 1080, mh = m.h || 1080, bw = box[2] * W, bh = box[3] * H, q = (o.fit === 'contain' ? Math.min : Math.max)(bw / mw, bh / mh) * clamp(o.zoom || 1, .2, 8), vw = Math.min(bw, mw * q), vh = Math.min(bh, mh * q), cw = vw / (mw * q), ch = vh / (mh * q), px = clamp(o.px || 0, -1, 1), py = clamp(o.py || 0, -1, 1), x0 = (1 - cw) / 2 * (1 + px), y0 = (1 - ch) / 2 * (1 + py), k = Math.min(W / (mw * cw), H / (mh * ch));
  return { crop: [x0, y0, x0 + cw, y0 + ch], s: vw / (mw * cw * k), x: box[0] + (bw - vw) / 2 / W * -px, y: box[1] + (bh - vh) / 2 / H * -py };
}
export function framed(m, o, W, H) { // fills the frame without cropping, so the hidden part can still be reached in the editor
  const mw = m.w || 1080, mh = m.h || 1080, a = Math.min(W / mw, H / mh), q = (o.fit === 'contain' ? Math.min : Math.max)(W / mw, H / mh) * clamp(o.zoom || 1, .2, 8), f = (v, p) => (v - 1) / 2 * -clamp(p || 0, -1, 1);
  return { crop: [0, 0, 1, 1], s: q / a, x: f(mw * q / W, o.px), y: f(mh * q / H, o.py) };
}
