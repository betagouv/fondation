/** the API refuses a news whose `**` are not paired: the odd segments are the ones in bold */
export function NewsText(props: { text: string }) {
  return (
    <p className="fr-mb-0">
      {props.text
        .split('**')
        .map((segment, index) => (index % 2 ? <strong key={index}>{segment}</strong> : segment))}
    </p>
  );
}
