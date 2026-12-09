import { type News, screenshotFor } from './news';

const screenshot = { alt: 'Le manuel ouvert', file: 'FON-1.png' };
const forMembers: News = { audiences: ['MEMBRE'], category: 'FEATURE', screenshot, text: 'Un **ajout**.' };
const member = { role: 'MEMBRE_DU_SIEGE' } as const;

describe('screenshotFor', () => {
  it('serves the screenshot of a published news of a space the reader reads', () => {
    expect(screenshotFor({ isPublished: true, news: forMembers, reader: member })).toEqual(screenshot);
  });

  it('serves a member screenshot to the secretariat, whose <img> cannot say it impersonates the member', () => {
    expect(
      screenshotFor({ isPublished: true, news: forMembers, reader: { role: 'ADJOINT_SECRETAIRE_GENERAL' } }),
    ).toEqual(screenshot);
  });

  it('serves nothing of a news not published yet', () => {
    expect(screenshotFor({ isPublished: false, news: forMembers, reader: member })).toBeNull();
  });

  it('serves nothing of a news written for a space the reader does not read', () => {
    const forSecretariat: News = { ...forMembers, audiences: ['SECRETARIAT_GENERAL'] };

    expect(screenshotFor({ isPublished: true, news: forSecretariat, reader: member })).toBeNull();
  });

  it('serves nothing of a news without screenshot, or whose file the build does not have', () => {
    const withoutScreenshot: News = { audiences: ['MEMBRE'], category: 'FIX', text: 'Une **correction**.' };

    expect(screenshotFor({ isPublished: true, news: withoutScreenshot, reader: member })).toBeNull();
    expect(screenshotFor({ isPublished: true, news: undefined, reader: member })).toBeNull();
  });
});
