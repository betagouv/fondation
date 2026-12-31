import './IndeterminateCheckbox.css';
import Checkbox from '@codegouvfr/react-dsfr/Checkbox';
import { useEffect, useRef, type ChangeEventHandler, type PropsWithChildren } from 'react';

export function IndeterminateCheckbox(
  props: PropsWithChildren<{
    checked: boolean;
    indeterminate: boolean;
    small: boolean;
    onChange: ChangeEventHandler<HTMLInputElement>;
  }>,
) {
  const checkboxRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    if (checkboxRef.current) {
      checkboxRef.current.indeterminate = props.checked && props.indeterminate;
    }
  }, [checkboxRef, props.indeterminate, props.checked]);

  return (
    <Checkbox
      small={props.small}
      options={[
        {
          label: props.children,
          nativeInputProps: {
            checked: props.checked,
            onChange: props.onChange,
            ref: checkboxRef,
          },
        },
      ]}
    ></Checkbox>
  );
}
