import { Info } from 'lucide-react'
import { useState } from 'react'
import { CATEGORIES, CATEGORY_INFO, percent } from '../../review/categories.ts'
import { moveAccuracy } from '../../review/review.ts'
import { Button } from '../common/Button.tsx'
import { Dialog } from '../common/Dialog.tsx'
import { CategoryIcon } from './CategoryIcon.tsx'

const score = (loss: number) => Math.round(moveAccuracy(loss))

function MethodDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="How reviews work" onClose={onClose}>
      <div className="space-y-3 leading-6">
        <p>
          Stockfish evaluates every position of the main line in your browser. Each evaluation becomes winning chances
          from 0% to 100%, and a move is judged by how much of them it gives away. A pawn matters more in an equal game
          than in one that is already won.
        </p>
        <dl className="divide-y divide-line border-y border-line">
          {CATEGORIES.map((category) => (
            <div key={category} className="flex gap-3 py-2">
              <CategoryIcon category={category} className="mt-0.5 size-5" />
              <div>
                <dt className="font-semibold">{CATEGORY_INFO[category].name}</dt>
                <dd className="text-muted">{CATEGORY_INFO[category].rule}</dd>
              </div>
            </div>
          ))}
        </dl>
        <h3 className="font-semibold">Accuracy</h3>
        <p>
          Every move scores from 0 to 100: {score(0)} for losing nothing, {score(0.05)} for losing {percent(0.05)},{' '}
          {score(0.1)} for {percent(0.1)} and {score(0.3)} for {percent(0.3)}. The accuracy is the average over a player’s
          moves, without forced ones.
        </p>
        <p>
          It is BoardZero’s own estimate. It is not an official score, a rating, or comparable with the accuracy other
          chess sites show. A deeper review can change categories and accuracy, most of all close to a threshold.
        </p>
        <p>Book moves come from the public domain openings list by Lichess, and count toward the accuracy like others.</p>
      </div>
    </Dialog>
  )
}

/** Opens the legend of all categories together with the method behind them. */
export function MethodButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="ghost" icon={Info} className="-mr-3" onClick={() => setOpen(true)}>
        How it works
      </Button>
      {open && <MethodDialog onClose={() => setOpen(false)} />}
    </>
  )
}
