// The one loud thing on a page: a giant still figure, with turning rings running off the corner.
export default function Headline({ title, value, text, children }) {
  return (
    <section className="headline">
      <div className="rings" aria-hidden="true"><i /><i /><i /></div>
      <h2>{title}</h2>
      <strong>{value}</strong>
      <p>{text}</p>
      {children}
    </section>
  )
}
