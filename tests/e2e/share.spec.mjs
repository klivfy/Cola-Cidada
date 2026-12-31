import { readFile } from 'node:fs/promises';
import { expect, go, POLITICIANS, seed, test, openMore } from './fixtures.mjs';

const photoPath = '/fotos/card-teste.svg';
const photo = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><path fill="#ff0066" d="M0 0h16v16H0z"/></svg>';

for (const scenario of [
  { name: 'com foto', photo: photoPath, loads: true },
  { name: 'sem foto' },
  { name: 'quando a foto falha', photo: photoPath, loads: false },
]) {
  test('baixa o card PNG ' + scenario.name, async ({ page }) => {
    if (scenario.photo) {
      await page.route('**' + photoPath, (route) =>
        scenario.loads ? route.fulfill({ contentType: 'image/svg+xml', body: photo }) : route.abort(),
      );
    }

    const politician = { ...POLITICIANS[0], photo: scenario.photo };
    await seed(page, { politicians: [politician] });
    await go(page, 'meus-politicos');
    await openMore(page);
    await page.getByRole('button', { name: 'Compartilhar card de ' + politician.name }).click();

    const preview = page.locator('#card-preview-wrap canvas');
    await expect(preview).toBeVisible();
    const portraitPixel = await preview.evaluate((canvas) => [...canvas.getContext('2d').getImageData(170, 310, 1, 1).data]);
    expect(portraitPixel).toEqual(scenario.loads ? [255, 0, 102, 255] : [247, 248, 245, 255]);

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Baixar Imagem PNG' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('monitor-cidadao-deputado-teste.png');

    const png = await readFile(await download.path());
    expect(png.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    expect(png.toString('ascii', 12, 16)).toBe('IHDR');
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1080]);
  });
}
