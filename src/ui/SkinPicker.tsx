import { SKINS, SKIN_DESC, SKIN_HE, SKIN_ICON, useSkin, type Skin } from './skin';

const MAIN: Skin[] = ['bloom', 'tech'];

/** Big preview cards for the two main looks, small buttons for the rest. Per device. */
export function SkinPicker() {
  const [skin, setSkin] = useSkin();
  const rest = SKINS.filter((s) => !MAIN.includes(s));
  return (
    <fieldset className="skin-pick">
      <legend>איך האפליקציה נראית</legend>
      <div className="skin-cards" role="radiogroup" aria-label="עיצוב">
        {MAIN.map((s) => (
          <button key={s} type="button" role="radio" aria-checked={skin === s} className={`skin-card sk-${s}` + (skin === s ? ' on' : '')} onClick={() => setSkin(s)}>
            <span className="sk-prev" aria-hidden>
              <i className="sk-a" /><i className="sk-b" /><i className="sk-c" />
              <span className="sk-ic">{SKIN_ICON[s]}</span>
            </span>
            <b>{SKIN_HE[s]}</b>
            <small>{SKIN_DESC[s]}</small>
            {skin === s && <span className="sk-check" aria-hidden>✓</span>}
          </button>
        ))}
      </div>
      <div className="skin-more">
        <span className="fine">עוד:</span>
        {rest.map((s) => <button key={s} type="button" className={'chip toggle' + (skin === s ? ' on' : '')} aria-pressed={skin === s} onClick={() => setSkin(s)}>{SKIN_ICON[s]} {SKIN_HE[s]}</button>)}
      </div>
      <p className="fine">העיצוב נשמר רק בטלפון הזה, אז את וזיו יכולים לבחור כל אחד משהו אחר.</p>
    </fieldset>
  );
}
