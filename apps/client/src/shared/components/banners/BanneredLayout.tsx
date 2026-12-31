import clsx from 'clsx';
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PropsWithChildren,
  type RefObject,
} from 'react';

import { ImpersonationBanner } from '@/features/auth/components/ImpersonationBanner';

import { ArchiveBanner } from './archived-banner/ArchivedSessionBanner';
import { StagingBanner } from './StagingBanner';

function Banners(props: PropsWithChildren<{ hidden: boolean; ref: RefObject<HTMLDivElement | null> }>) {
  return (
    <div
      ref={props.ref}
      className={clsx(
        'fixed top-0 right-(--fondation-scroll-lock-gutter) left-0 z-(--z-index-banner) flex flex-col',
        props.hidden && 'opacity-0',
      )}
    >
      {props.children}
    </div>
  );
}

export function BanneredLayout(props: PropsWithChildren) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState({ height: -1, hidden: false });

  useEffect(() => {
    if (!ref.current) return;

    const observer = new ResizeObserver(([entry]) => {
      const height = entry.contentRect.height;
      setState({ height, hidden: height === 0 });
    });

    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref]);

  return (
    <>
      <Banners hidden={state.hidden} ref={ref}>
        <StagingBanner />
        <ImpersonationBanner key={'ImpersonationBanner'} />
        <ArchiveBanner key={'ArchivedSessionBanner'} />
      </Banners>

      <div
        style={
          {
            '--fondation-banner-height': `${Math.max(state.height, 0)}px`,
            marginTop: state.height,
          } as CSSProperties
        }
      >
        {props.children}
      </div>
    </>
  );
}
