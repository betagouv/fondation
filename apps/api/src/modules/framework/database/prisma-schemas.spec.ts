import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const SCHEMAS_DIR = join(__dirname, '../../../../prisma/schemas');
const ATTRIBUTES = ['@@id', '@@unique', '@@index', '@@map', '@@schema'];

const byName = new Intl.Collator('en', { numeric: true });

type Model = { groups: string[][]; name: string };

function readModels(): Model[] {
  const schemas = readdirSync(SCHEMAS_DIR).map((file) => readFileSync(join(SCHEMAS_DIR, file), 'utf8'));

  return schemas.flatMap((schema) =>
    [...schema.matchAll(/^model (\w+) \{\n(.*?)^\}/gms)].map(([, name, body]) => ({
      groups: body!.split(/\n\s*\n/).map(linesOf),
      name: name!,
    })),
  );
}

function linesOf(group: string): string[] {
  return group
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('//'));
}

/** the primary key and the columns, then the relations, then the attributes, a blank line between them */
function sortedGroups(model: Model, modelNames: ReadonlySet<string>): string[][] {
  const lines = model.groups.flat();
  const isRelation = (line: string) => modelNames.has(/^\w+\s+(\w+)/.exec(line)?.[1] ?? '');
  const isPrimaryKey = (line: string) => / @id\b/.test(line);
  const rankOf = (attribute: string) => ATTRIBUTES.indexOf(/^@@\w+/.exec(attribute)![0]);

  const attributes = lines.filter((line) => line.startsWith('@@'));
  const fields = lines.filter((line) => !line.startsWith('@@')).toSorted((a, b) => byName.compare(a, b));
  const columns = fields.filter((line) => !isRelation(line));

  return [
    [...columns.filter(isPrimaryKey), ...columns.filter((line) => !isPrimaryKey(line))],
    fields.filter(isRelation),
    attributes.toSorted((a, b) => rankOf(a) - rankOf(b)),
  ].filter((group) => group.length > 0);
}

describe('Prisma schemas', () => {
  const models = readModels();
  const modelNames = new Set(models.map(({ name }) => name));

  it.each(models)('should keep the lines of $name in order, see apps/api/prisma/CLAUDE.md', (model) => {
    expect(model.groups).toEqual(sortedGroups(model, modelNames));
  });
});
