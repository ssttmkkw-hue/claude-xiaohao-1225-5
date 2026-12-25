import { useState } from 'preact/hooks';
import { collectible } from '../engine/registry';
import type { CardDef } from '../engine/types';
import { Dialog } from './table';
import { FAMILY, TYPES } from './theme';

/** Quick search for a single card. Used wherever the laboratory needs one. */
export function Picker({ title, filter, onPick, onClose, stay }: { title: string; filter?: (d: CardDef) => boolean; onPick: (id: string) => void; onClose: () => void; stay?: boolean }) {
  const [text, setText] = useState('');
  const [said, setSaid] = useState('');
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const list = collectible()
    .filter((d) => (!filter || filter(d)) && words.every((w) => `${d.name} ${d.text} ${d.tribes.join(' ')} ${FAMILY[d.arch].name} ${TYPES[d.type].name}`.toLowerCase().includes(w)))
    .sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
  return (
    <Dialog wide title={title} onClose={onClose}>
      <input id="picker-search" type="search" placeholder="Search names and effects" aria-label="Search cards" value={text} onInput={(e) => setText(e.currentTarget.value)} />
      <p class="soft" role="status">{said || `${list.length} cards`}</p>
      <div class="picker">
        {list.map((d) => (
          <button key={d.id} style={{ '--ink': FAMILY[d.arch].ink }} onClick={() => { onPick(d.id); if (stay) setSaid(`Added ${d.name}.`); else onClose(); }}>
            <span class="cost">{d.cost}</span>
            <b>{d.name}{d.type === 'creature' ? ` ${d.atk}/${d.hp}` : ''}</b>
            <span>{d.text}</span>
          </button>
        ))}
      </div>
    </Dialog>
  );
}
