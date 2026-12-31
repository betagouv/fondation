import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

import { LolfiNode, LolfiXmlSaxParser } from './lolfi-xml-sax-parser';

describe('LOLFI XML Parser', () => {
  const xml = `
    <?xml version="1.0" encoding="ISO-8859-1" ?>
    <lolfi>
      <entity id="1">
        <id>1001</id>
        <name>HANNAH ARENDT</name>
        <birth_year>1906</birth_year>
        <role null="TRUE" />
      </entity>
      <entity id="2">
        <id>1002</id>
        <name>ANTONIO GRAMSCI</name>
        <birth_year>1891</birth_year>
        <role>ADMIN</role>
      </entity>
    </lolfi>
  `;

  function collect<T>(array: T[]) {
    // oxlint-disable-next-line require-yield
    return async function* (source: AsyncIterable<T>) {
      for await (const item of source) array.push(item);
    };
  }

  it('should parse any xml stream', async () => {
    const parser = new LolfiXmlSaxParser({ tag: 'entity' });

    const destination: LolfiNode[] = [];
    await pipeline(Readable.from(xml), parser, collect(destination));

    expect(destination).toEqual([
      {
        attributes: { id: '1' },
        // oxfmt-ignore
        children: [
          { attributes: {}, children: [], content: '1001', name: 'id' },
          { attributes: {}, children: [], content: 'HANNAH ARENDT', name: 'name' },
          { attributes: {}, children: [], content: '1906', name: 'birth_year' },
          { attributes: {}, children: [], content: null, name: 'role' },
        ],
        content: null,
        name: 'entity',
      },
      {
        attributes: { id: '2' },
        // oxfmt-ignore
        children: [
          { attributes: {}, children: [], content: '1002', name: 'id' },
          { attributes: {}, children: [], content: 'ANTONIO GRAMSCI', name: 'name' },
          { attributes: {}, children: [], content: '1891', name: 'birth_year' },
          { attributes: {}, children: [], content: 'ADMIN', name: 'role' },
        ],
        content: null,
        name: 'entity',
      },
    ]);
  });
});
