import { Node, NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from '@tiptap/react';

import { Pulse } from '@/shared/ui/loaders';

import { makeEditorFilesUploader, type FilesUploader } from './editor-file-uploader';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    imagePreview: {
      uploadFiles: (options?: { files?: FileList | readonly File[] | null }) => ReturnType;
    };
  }
}

function ImageUploadNodeView(props: ReactNodeViewProps<HTMLImageElement>) {
  const { src, width, height } = props.node.attrs;

  if (!src) {
    return (
      <NodeViewWrapper>
        <div
          style={{
            alignItems: 'center',
            background: 'var(--background-alt-grey)',
            display: 'flex',
            height: 120,
            justifyContent: 'center',
            margin: '8px 0',
          }}
        >
          <Pulse />
        </div>
      </NodeViewWrapper>
    );
  }

  return (
    <NodeViewWrapper>
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          margin: '8px 0',
          position: 'relative',
          width: '100%',
        }}
      >
        <div
          style={{
            backgroundImage: `url(${src})`,
            backgroundRepeat: 'no-repeat',
            backgroundSize: 'contain',
            filter: 'blur(1px)',
            flexGrow: 0,
            flexShrink: 0,
            height,
            maxHeight: (height / width) * 400 + 'px',
            maxWidth: '400px',
            width,
            zIndex: 0,
          }}
        />
        <div
          style={{
            alignItems: 'center',
            background: 'rgb(0, 0, 0, 0.3)',
            display: 'flex',
            inset: '0',
            justifyContent: 'center',
            position: 'absolute',
            zIndex: 5,
          }}
        >
          <Pulse />
        </div>
      </div>
    </NodeViewWrapper>
  );
}

export const ImageUploadPreview = (filesUploader: FilesUploader) =>
  Node.create({
    name: 'imagePreview',

    atom: true,
    draggable: false,
    group: 'block',
    selectable: false,

    addAttributes() {
      return { dataFileName: null, height: null, src: null, width: null };
    },

    renderHTML() {
      return ['img-preview'];
    },

    parseHTML() {
      return [{ getAttrs: (node) => node.attributes, tag: 'img-preview' }];
    },

    addNodeView() {
      return ReactNodeViewRenderer(ImageUploadNodeView);
    },

    addCommands() {
      const showFileUploading = makeEditorFilesUploader(filesUploader);
      return {
        uploadFiles:
          (options?: { files?: FileList | readonly File[] | null | undefined }) =>
          ({ editor }) => {
            if (options?.files) {
              showFileUploading({ editor, files: [...options.files] });
            }

            return true;
          },
      };
    },
  });
