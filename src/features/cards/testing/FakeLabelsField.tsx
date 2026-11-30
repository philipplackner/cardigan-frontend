import type { LabelsFieldSlotProps } from '../components/CardDetailRoot'
import type { CardLabel } from '../types'
import { sampleCardLabels } from './sampleCards'

const toggleable: readonly CardLabel[] = Object.values(sampleCardLabels)

/**
 * A stand-in for the labels feature's Labels field. Lists the draft's labels as "Label {name}" in the
 * order it gets them, and offers "Toggle {name}" for the sample labels (a picker toggle, appended at
 * the end), "Drop {name}" for each listed label (the field dropping a label deleted elsewhere) and
 * "Manage labels". Every button is disabled while `disabled` is true.
 */
export function FakeLabelsField({
  labels,
  onChange,
  disabled,
  onLeaveWithoutSaving,
}: LabelsFieldSlotProps) {
  const toggle = (label: CardLabel) =>
    onChange(
      labels.some((each) => each.id === label.id)
        ? labels.filter((each) => each.id !== label.id)
        : [...labels, label],
    )
  const drop = (label: CardLabel) =>
    onChange(labels.filter((each) => each.id !== label.id))

  return (
    <div role="group" aria-label="Labels">
      <ul>
        {labels.map((label) => (
          <li key={label.id}>Label {label.name}</li>
        ))}
      </ul>
      {toggleable.map((label) => (
        <button
          key={`toggle-${label.id}`}
          type="button"
          disabled={disabled}
          onClick={() => toggle(label)}
        >
          Toggle {label.name}
        </button>
      ))}
      {labels.map((label) => (
        <button
          key={`drop-${label.id}`}
          type="button"
          disabled={disabled}
          onClick={() => drop(label)}
        >
          Drop {label.name}
        </button>
      ))}
      <button type="button" disabled={disabled} onClick={onLeaveWithoutSaving}>
        Manage labels
      </button>
    </div>
  )
}
