// Music and effects of a template are made on the device from the app's own generator
import * as media from '../../src/modules/media.js'; import * as audio from '../audio.js';
export async function makeSound(kind, id) { const q = { media: {} }, m = await media.importAsset(q, await audio.synth(kind, id), 'audio', () => {}), o = q.media[m]; o.id ||= m; o.name = (kind === 'music' ? audio.MUSIC : audio.SFX).find(x => x[0] === id)?.[1] || id; o.hasA = true; o.lib = id; return o; }
