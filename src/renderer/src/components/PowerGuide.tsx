import { useId, useState, type ReactNode } from 'react'
import type { PowerGuideText } from './powerGuides'
import './power-guide.css'
import { PLAYER } from '../player/full'

export function PowerGuide({ text, children }: { text: PowerGuideText; children?: ReactNode }) {
  const [expanded, setExpanded] = useState(false)
  const id = useId()

  return (
    <div className="power-guide">
      <button
        type="button"
        className="power-guide-toggle"
        aria-expanded={expanded}
        aria-controls={id}
        onClick={() => setExpanded(!expanded)}
      >
        <span className="power-guide-mark" aria-hidden="true">?</span>
        Как это работает
        <span className="power-guide-arrow" aria-hidden="true" />
      </button>
      <div id={id} className="power-guide-panel" hidden={!expanded}>
        {expanded && (
          <>
            <p className="power-guide-authority">{text.authority}</p>
            <div className="power-guide-reading">
              <div>
                <h4>Как считают</h4>
                <ol>{text.steps.map((step) => <li key={step}>{step}</li>)}</ol>
              </div>
              <div>
                <div className="power-guide-example">
                  <h4>Пример</h4>
                  <p>{text.example}</p>
                </div>
                {!PLAYER && <><h4>Что можно сделать</h4>
                <p>{text.play}</p></>}
              </div>
            </div>
            {children && (
              <details className="power-guide-rules">
                <summary>Устав и подробности</summary>
                {children}
              </details>
            )}
          </>
        )}
      </div>
    </div>
  )
}
