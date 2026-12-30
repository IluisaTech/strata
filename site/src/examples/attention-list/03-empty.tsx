import { List } from '@iluisa/strata/kit';

export default function Empty() {
  return <List label="Needs you" preset="attention" items={[]} empty="Nothing needs a look." />;
}
