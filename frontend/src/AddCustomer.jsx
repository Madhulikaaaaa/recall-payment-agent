export default function AddCustomer({ onAdd, onCancel }) {
  const submit = (e) => {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.target))
    onAdd({ name: f.name.trim(), business: f.business.trim(), amount: Number(f.amount), dueDate: f.dueDate })
  }
  return (
    <form className="panel form" onSubmit={submit}>
      <h2>Add customer</h2>
      <label>Customer name<input name="name" required pattern=".*\S.*" /></label>
      <label>Business name<input name="business" required pattern=".*\S.*" /></label>
      <label>Amount due (₹)<input name="amount" type="number" min="1" required /></label>
      <label>Due date<input name="dueDate" type="date" required /></label>
      <div className="actions">
        <button className="primary">Add</button>
        <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}
