import { type News, screenshotFor } from './news';

const screenshot = { alt: 'Le manuel ouvert', file: 'FON-1.png' };
const forMembres: News = { audiences: ['MEMBRE'], category: 'FEATURE', screenshot, text: 'Un **ajout**.' };
const membre = { role: 'MEMBRE_DU_SIEGE' } as const;

describe('screenshotFor', () => {
  it('serves the screenshot of a published news of a space the reader reads', () => {
    expect(screenshotFor({ isPublished: true, news: forMembres, reader: membre })).toEqual(screenshot);
  });

  it('serves a membre screenshot to the secretariat, whose <img> cannot say it impersonates the membre', () => {
    expect(
      screenshotFor({ isPublished: true, news: forMembres, reader: { role: 'SECRETARIAT_GENERAL' } }),
    ).toEqual(screenshot);
  });

  it('serves nothing of a news not published yet', () => {
    expect(screenshotFor({ isPublished: false, news: forMembres, reader: membre })).toBeNull();
  });

  it('serves nothing of a news written for a space the reader does not read', () => {
    const forSecretariat: News = { ...forMembres, audiences: ['SECRETARIAT_GENERAL'] };

    expect(screenshotFor({ isPublished: true, news: forSecretariat, reader: membre })).toBeNull();
  });

  it('serves nothing of a news without screenshot, or whose file the build does not have', () => {
    const withoutScreenshot: News = { audiences: ['MEMBRE'], category: 'FIX', text: 'Une **correction**.' };

    expect(screenshotFor({ isPublished: true, news: withoutScreenshot, reader: membre })).toBeNull();
    expect(screenshotFor({ isPublished: true, news: undefined, reader: membre })).toBeNull();
  });
});
