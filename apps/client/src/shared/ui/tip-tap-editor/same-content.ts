import { dataFileIdKey } from './extensions/constant';

/** the API renews the address of a stored file once it has expired: its id alone tells which file it is */
export function isSameContent(saved: string, written: string): boolean {
  return saved === written || withoutFileAddresses(saved) === withoutFileAddresses(written);
}

function withoutFileAddresses(html: string): string {
  const { body } = new DOMParser().parseFromString(html, 'text/html');
  for (const $media of body.querySelectorAll(`:is(img, video)[${dataFileIdKey}]`)) {
    $media.removeAttribute('src');
  }

  return body.innerHTML;
}
