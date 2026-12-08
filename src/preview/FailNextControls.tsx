type Failure<Method extends string, Error extends { kind: string }> = {
  label: string
  method: Method
  error: Error
}

type FailNextControlsProps<
  Method extends string,
  Error extends { kind: string },
> = {
  failures: readonly Failure<Method, Error>[]
  failNext: (method: Method, error: Error) => void
  log: readonly string[]
  addLog: (line: string) => void
}

export function FailNextControls<
  Method extends string,
  Error extends { kind: string },
>({ failures, failNext, log, addLog }: FailNextControlsProps<Method, Error>) {
  return (
    <>
      <p className="text-text-muted">Fail the next call</p>
      {failures.map(({ label, method, error }) => (
        <button
          key={label}
          type="button"
          className="text-accent"
          onClick={() => {
            failNext(method, error)
            addLog(`next ${method} fails: ${error.kind}`)
          }}
        >
          {label}
        </button>
      ))}
      <ul className="flex flex-col gap-2 pt-6 text-text-muted">
        {log.map((line, index) => (
          <li key={index}>{line}</li>
        ))}
      </ul>
    </>
  )
}
