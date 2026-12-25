import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, LocateFixed, Search, X } from 'lucide-react';
import { closestCampuses, loadCampuses, searchCampuses } from './lib/campus';
import { readPosition } from './lib/weather-client';

/** A native dialog keeps focus inside, closes on Escape and returns focus. */
export default function CampusPicker({ current, onChoose, onClose }) {
  const dialog = useRef(null);
  const [list, setList] = useState(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [near, setNear] = useState(null);
  const [message, setMessage] = useState('');
  const [finding, setFinding] = useState(false);

  const load = () => {
    setFailed(false);
    loadCampuses().then(setList, () => setFailed(true));
  };
  // Layout effect: focus has to go back before the dialog leaves the page.
  useLayoutEffect(() => {
    const element = dialog.current, opener = document.activeElement;
    element.showModal();
    element.querySelector('input').focus();
    return () => { element.close(); opener?.focus?.({ preventScroll: true }); };
  }, []);
  useEffect(load, []);
  const matches = useMemo(() => list && query.trim() ? searchCampuses(list, query) : null, [list, query]);

  async function findNear() {
    setFinding(true); setMessage('');
    const position = await readPosition();
    if (!position) setMessage('Your location isn’t available. Search by name instead.');
    else {
      const found = closestCampuses(list, { lat: position.latitude, lon: position.longitude });
      setNear(found); setQuery('');
      if (!found.length) setMessage('No campus found within 50 miles. Search by name instead.');
    }
    setFinding(false);
  }
  const rows = matches ? matches.map(campus => ({ campus })) : near;
  const status = failed ? '' : !list ? 'Loading campuses…' : matches && !matches.length ? 'No match. Try the full name or the city.'
    : matches ? `${matches.length} ${matches.length === 1 ? 'match' : 'matches'}` : near?.length ? 'Closest to you' : '';
  return (
    <dialog ref={dialog} className="campus-dialog" aria-labelledby="campus-title" onCancel={e => { e.preventDefault(); onClose(); }}
      onClick={e => { if (e.target === dialog.current) onClose(); }}>
      <div className="campus-panel">
        <div className="campus-head">
          <h2 id="campus-title">Choose your campus</h2>
          <button type="button" className="campus-close" aria-label="Close" onClick={onClose}><X size={19} /></button>
        </div>
        <label className="campus-search">
          <Search size={18} aria-hidden="true" />
          <input type="search" autoComplete="off" spellCheck="false" aria-label="Search by school, initials or city" placeholder="School, initials or city"
            value={query} onChange={e => { setQuery(e.target.value); setMessage(''); }}
            onKeyDown={e => { 
              if (e.key !== 'Enter') return;
              e.preventDefault(); // Focus moves to the opening button, which this key press must not click.
              if (matches?.length) onChoose(matches[0]);
            }} />
        </label>
        <button type="button" className="campus-near" disabled={!list || finding} onClick={findNear}><LocateFixed size={17} aria-hidden="true" /> {finding ? 'Finding…' : 'Find campuses near me'}</button>
        <p className="campus-status" role="status">{message || status}</p>
        {failed && <p role="alert" className="campus-status">The campus list didn’t load. <button type="button" className="campus-retry" onClick={load}>Try again</button></p>}
        {!!rows?.length && <ul className="campus-results">{rows.map(({ campus, km }) => (
          <li key={campus.id}><button type="button" onClick={() => onChoose(campus)}>
            <span><strong>{campus.name}</strong><small>{campus.city}, {campus.state}</small></span>
            {campus.id === current?.id ? <Check size={18} aria-label="Current campus" /> : km !== undefined ? <small>{Math.max(.1, km / 1.609).toFixed(km < 16 ? 1 : 0)} mi</small> : null}
          </button></li>
        ))}</ul>}
        <p className="campus-note">Your campus is saved only on this device. A location lookup happens here and isn’t saved or sent to Layer.</p>
      </div>
    </dialog>
  );
}
