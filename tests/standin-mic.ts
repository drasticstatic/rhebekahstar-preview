import type { Page } from "@playwright/test";

/*
 * A stand-in microphone for the voice tests.
 *
 * On a Mac, the test browser's own "made-up microphone" still reaches for the
 * real microphone device, which can put a permission question on the screen
 * and then never answers. So the tests do not use it. Instead, before the page
 * loads, the page's own request for a microphone is answered with a sound made
 * inside the page: a hummed A (220 hertz) with a few overtones, the way a
 * voice has. No real device is touched and nothing is asked of anybody.
 *
 * Everything after that request is the site's real code.
 */
export async function standInMicrophone(page: Page) {
  await page.addInitScript(() => {
    const asked: MediaStreamConstraints[] = [];
    Object.defineProperty(window, "__micAsked", { value: asked });
    navigator.mediaDevices.getUserMedia = async (constraints?: MediaStreamConstraints) => {
      asked.push(constraints ?? {});
      const audio = new AudioContext();
      const out = audio.createMediaStreamDestination();
      [
        [220, 0.5],
        [440, 0.3],
        [660, 0.18],
        [880, 0.1],
      ].forEach(([hz, level]) => {
        const voice = audio.createOscillator();
        const gain = audio.createGain();
        voice.frequency.value = hz;
        gain.gain.value = level;
        voice.connect(gain).connect(out);
        voice.start();
      });
      await audio.resume();
      return out.stream;
    };
  });
}
