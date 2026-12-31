## Multipart

### `@UseMultipartBody`

Will parse a `multipart/form-data` encoded body with a zod schema.
If the body contains files, it will try to store them to the S3 compatible
storage available.

**properties**

| name          | description                                                                                                   |
| ------------- | ------------------------------------------------------------------------------------------------------------- |
| schema        | The zod schema for the body. It acts as a special DTO for multipart data                                      |
| destination   | An optional function that returns the destination path in the S3 storage                                      |
| overrideFiles | When true (by default) the interceptor will replace all files by a simple object referring to the stored file |
| maxFileBytes  | The size from which an upload is cut while it is received, `ATTACHMENT_MAX_BYTES` by default                  |
| deleteOnFail  | If the request fails, the interceptor will delete the file from the S3 storage, unless `false`                |

**sequence**

```mermaid
stateDiagram-v2
  direction LR
  Multer: Request parsed with multer
  Multer --> BodyParser
  BodyParser --> Store
  Store --> Controller

  note right of BodyParser
   Will parse the body using the schema, and replace all `z.file()` with a `node:buffer.File`
  end note

  note right of Store
   Will store the files to the `destination`, and save the path to the `files` table,
   it will also replace the body with a structure
  end note
```

### Examples:

I want to attach pictures to an existing rapport.

```ts
// src/modules/rapport/rapport.controller.ts
import { FILE_EXTENSIONS, FILE_MIME_TYPES, UseMultipartBody, type Multipart } from '../framework/files';

class RapportPicturesDto extends createZodDto(
  z.object({
    files: z
      .array(
        // only allow max 5 images, of less than 5Mb each
        z
          .file()
          .mime([FILE_MIME_TYPES.jpg, FILE_MIME_TYPES.png])
          .max(5 * 1024 * 1024),
      )
      .max(5),
  }),
) {}

@Post('/:rapportId/images')
@UseMultipartBody({
  // Will delete all files, if the request fails
  // Overrides the `request.body.files` with
  //       `{ id: string; name: string; path: string; type: FileMimeType }`
  destination: ({ id, mimetype, request }) =>
    `reports/${request.params.rapportId}/${id}.${FILE_EXTENSIONS[mimetype]}`,
  schema: RapportPicturesDto,
})
attachRapportImages(@Body() { files }: Multipart<typeof RapportPicturesDto>) {
  return this.rapports.attach({ fileIds: files.map(({ id }) => id) });
}
```

I want to keep the buffer available for pipes

```ts
class ImportDto extends createZodDto(z.object({ file: z.file().mime(FILE_MIME_TYPES.xlsx) })) {}

class ImportPipe implements PipeTransform<z.infer<typeof ImportDto.schema>, number> {
  // ...
}

@Post('/import')
@UseMultipartBody({
  // Even if the request fails, we keep the file stored on the S3 (e.g. for debugging purposes)
  deleteOnFail: false,
  destination: ({ id, mimetype }) => `imports/${id}.${FILE_EXTENSIONS[mimetype]}`,
  // Will keep a `node:buffer.File` instead of replacing it with `{ id: string... }`
  overrideFiles: false,
  schema: ImportDto,
})
import(@Body(ImportPipe) linesCount: number) {
  // ...
}
```

I want to parse the multipart body, with files, but I don't want to store them

```ts
class ImportDto extends createZodDto(z.object({ file: z.file().mime(FILE_MIME_TYPES.xlsx) })) {}

@Post('/import')
@UseMultipartBody({ schema: ImportDto })
import(@Body() body: z.infer<typeof ImportDto.schema>) {
  // ...
}
```
