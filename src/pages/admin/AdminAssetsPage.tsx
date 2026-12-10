import { Fragment, useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import {
  allocateAsset,
  assetsDueForReturn,
  availableAssetsAdmin,
  INVOICE_ACCEPT,
  INVOICE_MAX_BYTES,
  createAsset,
  downloadAssetInvoice,
  exportAssetsCsv,
  listAssetCategoriesAdmin,
  listAssetsAdmin,
  markAssetAvailable,
  retireAsset,
  returnAsset,
  saveAssetWarranty,
  uploadAssetInvoice,
  type AssetCategoryOption,
} from '../../api/assets'
import { searchEmployeeOptions, type EmployeeOption } from '../../api/employees'
import { getErrorMessage } from '../../api/client'
import type { AssetAllocationResponse, AssetResponse, AssetStatus, Page } from '../../api/types'
import { Alert } from '../../components/Alert'
import { Pagination } from '../../components/Pagination'
import { SearchSelect, type SearchSelectOption } from '../../components/SearchSelect'
import { StatusBadge } from '../../components/StatusBadge'

function toEmployeeOption(e: EmployeeOption): SearchSelectOption {
  return {
    value: String(e.id),
    label: e.name,
    sublabel: `${e.employeeCode}${e.department ? ' · ' + e.department : ''}`,
  }
}

const EMPTY_CREATE = {
  assetTag: '',
  categoryId: '',
  model: '',
  serialNumber: '',
  purchaseDate: '',
  purchaseCost: '',
  usefulLifeMonths: '',
  salvageValue: '',
  warrantyMonths: '',
  warrantyVendor: '',
}

const WARRANTY_BADGE: Record<string, string> = {
  ACTIVE: 'badge-active',
  EXPIRING_SOON: 'badge-pending',
  EXPIRED: 'badge-rejected',
}
const WARRANTY_LABEL: Record<string, string> = { ACTIVE: 'In warranty', EXPIRING_SOON: 'Expiring soon', EXPIRED: 'Expired' }

function invoiceProblem(file: File): string | null {
  if (!INVOICE_ACCEPT.split(',').includes(file.type)) return 'The invoice must be a PDF, JPEG or PNG file.'
  if (file.size > INVOICE_MAX_BYTES) return 'The invoice must be 10 MB or smaller.'
  return null
}

export function AdminAssetsPage() {
  const [categories, setCategories] = useState<AssetCategoryOption[]>([])
  const [categoriesError, setCategoriesError] = useState<string | null>(null)
  const [employeesError, setEmployeesError] = useState<string | null>(null)

  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  // ---- Create asset ----
  const [createForm, setCreateForm] = useState(EMPTY_CREATE)
  const [creating, setCreating] = useState(false)
  const [createInvoice, setCreateInvoice] = useState<File | null>(null)
  const createInvoiceInput = useRef<HTMLInputElement>(null)

  // ---- Warranty editor / invoice upload on register rows ----
  const [warrantyEditId, setWarrantyEditId] = useState<number | null>(null)
  const [warrantyForm, setWarrantyForm] = useState({ startDate: '', months: '', vendor: '' })
  const [savingWarranty, setSavingWarranty] = useState(false)
  const rowInvoiceInput = useRef<HTMLInputElement>(null)
  const [invoiceTargetId, setInvoiceTargetId] = useState<number | null>(null)

  // ---- Allocate ----
  const [availableAssets, setAvailableAssets] = useState<AssetResponse[]>([])
  const [allocateAssetId, setAllocateAssetId] = useState('')
  const [allocateEmployeeId, setAllocateEmployeeId] = useState('')
  const [expectedReturnDate, setExpectedReturnDate] = useState('')
  const [allocating, setAllocating] = useState(false)

  // ---- Return ----
  const [allocatedAssets, setAllocatedAssets] = useState<AssetResponse[]>([])
  const [returnAssetId, setReturnAssetId] = useState('')
  const [conditionNotes, setConditionNotes] = useState('')
  const [sendToRepair, setSendToRepair] = useState(false)
  const [returning, setReturning] = useState(false)

  // ---- Register / filters ----
  const [filterCategoryId, setFilterCategoryId] = useState('')
  const [filterStatus, setFilterStatus] = useState<AssetStatus | ''>('')
  const [filterQ, setFilterQ] = useState('')
  const [page, setPage] = useState(0)
  const [assets, setAssets] = useState<Page<AssetResponse> | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)

  // ---- Due for return ----
  const [dueForReturn, setDueForReturn] = useState<AssetAllocationResponse[] | null>(null)

  const loadPickerData = useCallback(() => {
    availableAssetsAdmin()
      .then((p) => setAvailableAssets(p.content))
      .catch((err) => setError(getErrorMessage(err)))
    listAssetsAdmin({ status: 'ALLOCATED', size: 500 })
      .then((p) => setAllocatedAssets(p.content))
      .catch((err) => setError(getErrorMessage(err)))
  }, [])

  const loadAssets = useCallback(
    (pageToLoad: number) => {
      listAssetsAdmin({
        categoryId: filterCategoryId ? Number(filterCategoryId) : undefined,
        status: filterStatus || undefined,
        q: filterQ || undefined,
        page: pageToLoad,
      })
        .then((data) => {
          setAssets(data)
          setPage(pageToLoad)
        })
        .catch((err) => setError(getErrorMessage(err)))
    },
    [filterCategoryId, filterStatus, filterQ],
  )

  useEffect(() => {
    listAssetCategoriesAdmin()
      .then(setCategories)
      .catch((err) => setCategoriesError(getErrorMessage(err)))
    loadPickerData()
    assetsDueForReturn(0, 10)
      .then((p) => setDueForReturn(p.content))
      .catch(() => {
        // Non-critical widget — the main register below is the source of truth.
      })
  }, [loadPickerData])

  useEffect(() => {
    loadAssets(0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterCategoryId, filterStatus, filterQ])

  const categoryOptions: SearchSelectOption[] = categories.map((c) => ({ value: String(c.id), label: c.name }))
  // Server-side typeahead (see SearchSelect's loadOptions doc comment) — no
  // seed needed below: allocateEmployeeId only ever gets set by picking an
  // option out of this dropdown.
  const loadEmployeeOptions = useCallback((query: string) => {
    return searchEmployeeOptions(query)
      .then((opts) => {
        setEmployeesError(null)
        return opts.map(toEmployeeOption)
      })
      .catch((err) => {
        setEmployeesError(getErrorMessage(err))
        return []
      })
  }, [])
  const availableAssetOptions: SearchSelectOption[] = availableAssets.map((a) => ({
    value: String(a.id),
    label: `${a.assetTag} — ${a.category}`,
    sublabel: a.model ?? undefined,
  }))
  const allocatedAssetOptions: SearchSelectOption[] = allocatedAssets.map((a) => ({
    value: String(a.id),
    label: `${a.assetTag} — ${a.category}`,
    sublabel: a.model ?? undefined,
  }))

  function refreshAfterMutation() {
    loadAssets(page)
    loadPickerData()
    assetsDueForReturn(0, 10)
      .then((p) => setDueForReturn(p.content))
      .catch(() => {})
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    if (!createForm.assetTag.trim() || !createForm.categoryId) {
      setError('Please enter an asset tag and choose a category.')
      return
    }
    const months = createForm.warrantyMonths ? Number(createForm.warrantyMonths) : null
    if (months !== null && (!Number.isInteger(months) || months < 1)) {
      setError('Warranty period must be a whole number of months, at least 1.')
      return
    }
    if (months !== null && !createForm.purchaseDate) {
      setError('Enter the purchase date so the warranty has a start date.')
      return
    }
    if (createInvoice) {
      const problem = invoiceProblem(createInvoice)
      if (problem) {
        setError(problem)
        return
      }
    }
    setCreating(true)
    try {
      const created = await createAsset({
        assetTag: createForm.assetTag.trim(),
        categoryId: Number(createForm.categoryId),
        model: createForm.model || undefined,
        serialNumber: createForm.serialNumber || undefined,
        purchaseDate: createForm.purchaseDate || null,
        purchaseCost: createForm.purchaseCost ? Number(createForm.purchaseCost) : null,
        usefulLifeMonths: createForm.usefulLifeMonths ? Number(createForm.usefulLifeMonths) : null,
        salvageValue: createForm.salvageValue ? Number(createForm.salvageValue) : null,
      })
      // The warranty and invoice are separate calls; if one fails the asset itself is already saved.
      const followUps: string[] = []
      if (months !== null) {
        try {
          await saveAssetWarranty(created.id, { startDate: null, months, vendor: createForm.warrantyVendor.trim() || null })
        } catch (err) {
          followUps.push(`warranty not saved (${getErrorMessage(err)})`)
        }
      }
      if (createInvoice) {
        try {
          await uploadAssetInvoice(created.id, createInvoice)
        } catch (err) {
          followUps.push(`invoice not uploaded (${getErrorMessage(err)})`)
        }
      }
      if (followUps.length > 0) {
        setError(`Asset added, but ${followUps.join(' and ')}. You can add them from the register below.`)
      } else {
        setSuccess('Asset added to the register.')
      }
      setCreateForm(EMPTY_CREATE)
      setCreateInvoice(null)
      if (createInvoiceInput.current) createInvoiceInput.current.value = ''
      refreshAfterMutation()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setCreating(false)
    }
  }

  async function handleAllocate(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    if (!allocateAssetId || !allocateEmployeeId) {
      setError('Please choose both an asset and an employee to allocate to.')
      return
    }
    setAllocating(true)
    try {
      await allocateAsset(Number(allocateAssetId), {
        employeeId: Number(allocateEmployeeId),
        expectedReturnDate: expectedReturnDate || null,
      })
      setSuccess('Asset allocated.')
      setAllocateAssetId('')
      setAllocateEmployeeId('')
      setExpectedReturnDate('')
      refreshAfterMutation()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setAllocating(false)
    }
  }

  async function handleReturn(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    if (!returnAssetId) {
      setError('Please choose an asset to return.')
      return
    }
    setReturning(true)
    try {
      await returnAsset(Number(returnAssetId), { conditionNotes: conditionNotes || undefined, sendToRepair })
      setSuccess('Asset returned.')
      setReturnAssetId('')
      setConditionNotes('')
      setSendToRepair(false)
      refreshAfterMutation()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setReturning(false)
    }
  }

  async function handleRetire(id: number) {
    if (!window.confirm('Retire this asset? It will no longer be available to allocate.')) return
    setBusyId(id)
    setError(null)
    try {
      await retireAsset(id)
      refreshAfterMutation()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  async function handleMarkAvailable(id: number) {
    setBusyId(id)
    setError(null)
    try {
      await markAssetAvailable(id)
      refreshAfterMutation()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  function startWarrantyEdit(a: AssetResponse) {
    setWarrantyEditId(a.id)
    setWarrantyForm({
      startDate: a.warrantyStartDate ?? '',
      months: a.warrantyMonths != null ? String(a.warrantyMonths) : '',
      vendor: a.warrantyVendor ?? '',
    })
  }

  async function handleSaveWarranty(a: AssetResponse) {
    setError(null)
    setSuccess(null)
    const months = warrantyForm.months ? Number(warrantyForm.months) : null
    if (months !== null && (!Number.isInteger(months) || months < 1)) {
      setError('Warranty period must be a whole number of months, at least 1.')
      return
    }
    setSavingWarranty(true)
    try {
      await saveAssetWarranty(a.id, {
        startDate: warrantyForm.startDate || null,
        months,
        vendor: warrantyForm.vendor.trim() || null,
      })
      setSuccess(months === null ? 'Warranty cleared.' : 'Warranty saved.')
      setWarrantyEditId(null)
      loadAssets(page)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSavingWarranty(false)
    }
  }

  function chooseInvoiceFor(id: number) {
    setInvoiceTargetId(id)
    rowInvoiceInput.current?.click()
  }

  async function handleRowInvoiceChosen(file: File | undefined) {
    const id = invoiceTargetId
    if (rowInvoiceInput.current) rowInvoiceInput.current.value = ''
    if (!file || id === null) return
    setError(null)
    setSuccess(null)
    const problem = invoiceProblem(file)
    if (problem) {
      setError(problem)
      return
    }
    setBusyId(id)
    try {
      await uploadAssetInvoice(id, file)
      setSuccess('Invoice uploaded.')
      loadAssets(page)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  async function handleDownloadInvoice(a: AssetResponse) {
    try {
      await downloadAssetInvoice(a.id, a.invoiceFileName ?? `invoice-${a.assetTag}`)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  async function handleExport() {
    try {
      await exportAssetsCsv()
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>Assets</h1>
        <p>The company asset register — add equipment, allocate and return it, and retire what&apos;s end-of-life.</p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {success && <Alert kind="success">{success}</Alert>}
      {categoriesError && <Alert kind="error">Could not load categories: {categoriesError}</Alert>}
      {employeesError && <Alert kind="error">Could not search employees: {employeesError}</Alert>}

      <div className="card">
        <h2>Add an asset</h2>
        <form onSubmit={handleCreate}>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="assetTag">Asset tag</label>
              <input
                id="assetTag"
                value={createForm.assetTag}
                onChange={(e) => setCreateForm((f) => ({ ...f, assetTag: e.target.value }))}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="category">Category</label>
              <SearchSelect
                id="category"
                options={categoryOptions}
                value={createForm.categoryId}
                onChange={(v) => setCreateForm((f) => ({ ...f, categoryId: v }))}
                placeholder="Search categories…"
              />
            </div>
            <div className="form-field">
              <label htmlFor="model">Model</label>
              <input id="model" value={createForm.model} onChange={(e) => setCreateForm((f) => ({ ...f, model: e.target.value }))} />
            </div>
            <div className="form-field">
              <label htmlFor="serialNumber">Serial number</label>
              <input
                id="serialNumber"
                value={createForm.serialNumber}
                onChange={(e) => setCreateForm((f) => ({ ...f, serialNumber: e.target.value }))}
              />
            </div>
            <div className="form-field">
              <label htmlFor="purchaseDate">Purchase date</label>
              <input
                id="purchaseDate"
                type="date"
                value={createForm.purchaseDate}
                onChange={(e) => setCreateForm((f) => ({ ...f, purchaseDate: e.target.value }))}
              />
            </div>
            <div className="form-field">
              <label htmlFor="purchaseCost">Purchase cost</label>
              <input
                id="purchaseCost"
                type="number"
                min="0"
                step="0.01"
                value={createForm.purchaseCost}
                onChange={(e) => setCreateForm((f) => ({ ...f, purchaseCost: e.target.value }))}
              />
            </div>
            <div className="form-field">
              <label htmlFor="usefulLifeMonths">Useful life (months)</label>
              <input
                id="usefulLifeMonths"
                type="number"
                min="1"
                value={createForm.usefulLifeMonths}
                onChange={(e) => setCreateForm((f) => ({ ...f, usefulLifeMonths: e.target.value }))}
              />
            </div>
            <div className="form-field">
              <label htmlFor="salvageValue">Salvage value</label>
              <input
                id="salvageValue"
                type="number"
                min="0"
                step="0.01"
                value={createForm.salvageValue}
                onChange={(e) => setCreateForm((f) => ({ ...f, salvageValue: e.target.value }))}
              />
            </div>
          </div>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="warrantyMonths">Warranty / guarantee period (months)</label>
              <input
                id="warrantyMonths"
                type="number"
                min="1"
                step="1"
                value={createForm.warrantyMonths}
                onChange={(e) => setCreateForm((f) => ({ ...f, warrantyMonths: e.target.value }))}
              />
            </div>
            <div className="form-field">
              <label htmlFor="warrantyVendor">Warranty provider</label>
              <input
                id="warrantyVendor"
                maxLength={200}
                value={createForm.warrantyVendor}
                onChange={(e) => setCreateForm((f) => ({ ...f, warrantyVendor: e.target.value }))}
              />
            </div>
            <div className="form-field">
              <label htmlFor="createInvoice">Purchase invoice (PDF, JPEG or PNG, up to 10 MB)</label>
              <input
                id="createInvoice"
                ref={createInvoiceInput}
                type="file"
                accept={INVOICE_ACCEPT}
                onChange={(e) => setCreateInvoice(e.target.files?.[0] ?? null)}
              />
            </div>
          </div>
          <p className="hint">The warranty counts from the purchase date. Purchase/depreciation fields are optional — leave them blank if book value tracking isn&apos;t needed.</p>
          <div className="form-actions">
            <button type="submit" className="btn" disabled={creating}>
              {creating ? 'Adding…' : 'Add asset'}
            </button>
          </div>
        </form>
      </div>

      <div className="dashboard-grid">
        <div className="card">
          <h2>Allocate an asset</h2>
          <form onSubmit={handleAllocate}>
            <div className="form-field">
              <label htmlFor="allocateAsset">Available asset</label>
              <SearchSelect
                id="allocateAsset"
                options={availableAssetOptions}
                value={allocateAssetId}
                onChange={setAllocateAssetId}
                placeholder="Search available assets…"
                emptyMessage="Nothing available right now"
              />
            </div>
            <div className="form-field" style={{ marginTop: 10 }}>
              <label htmlFor="allocateEmployee">Employee</label>
              <SearchSelect
                id="allocateEmployee"
                options={[]}
                loadOptions={loadEmployeeOptions}
                value={allocateEmployeeId}
                onChange={setAllocateEmployeeId}
                placeholder="Search employees…"
              />
            </div>
            <div className="form-field" style={{ marginTop: 10 }}>
              <label htmlFor="expectedReturnDate">Expected return date (optional)</label>
              <input
                id="expectedReturnDate"
                type="date"
                value={expectedReturnDate}
                onChange={(e) => setExpectedReturnDate(e.target.value)}
              />
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-sm" disabled={allocating}>
                {allocating ? 'Allocating…' : 'Allocate'}
              </button>
            </div>
          </form>
        </div>

        <div className="card">
          <h2>Return an asset</h2>
          <form onSubmit={handleReturn}>
            <div className="form-field">
              <label htmlFor="returnAsset">Allocated asset</label>
              <SearchSelect
                id="returnAsset"
                options={allocatedAssetOptions}
                value={returnAssetId}
                onChange={setReturnAssetId}
                placeholder="Search allocated assets…"
                emptyMessage="Nothing currently allocated"
              />
            </div>
            <div className="form-field" style={{ marginTop: 10 }}>
              <label htmlFor="conditionNotes">Condition notes</label>
              <textarea id="conditionNotes" value={conditionNotes} onChange={(e) => setConditionNotes(e.target.value)} maxLength={255} />
            </div>
            <div className="form-actions">
              <label>
                <input type="checkbox" checked={sendToRepair} onChange={(e) => setSendToRepair(e.target.checked)} /> Send to repair
              </label>
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-sm" disabled={returning}>
                {returning ? 'Returning…' : 'Return'}
              </button>
            </div>
          </form>
        </div>

        {dueForReturn && dueForReturn.length > 0 && (
          <div className="card">
            <h2>Due for return</h2>
            <ul className="upcoming-list">
              {dueForReturn.map((a) => (
                <li key={a.id}>
                  <strong>{a.expectedReturnDate}</strong> &middot; {a.asset.assetTag} &middot; {a.employee.name}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="card">
        <div className="section-toolbar">
          <h2 style={{ margin: 0 }}>Asset register</h2>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleExport}>
            Export CSV
          </button>
        </div>
        <div className="form-grid">
          <div className="form-field">
            <label htmlFor="filterCategory">Category</label>
            <select id="filterCategory" value={filterCategoryId} onChange={(e) => setFilterCategoryId(e.target.value)}>
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="filterStatus">Status</label>
            <select id="filterStatus" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value as AssetStatus | '')}>
              <option value="">All statuses</option>
              <option value="AVAILABLE">Available</option>
              <option value="ALLOCATED">Allocated</option>
              <option value="IN_REPAIR">In repair</option>
              <option value="RETIRED">Retired</option>
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="filterQ">Search</label>
            <input
              id="filterQ"
              value={filterQ}
              onChange={(e) => setFilterQ(e.target.value)}
              placeholder="Asset tag, model, serial…"
            />
          </div>
        </div>

        <input
          ref={rowInvoiceInput}
          type="file"
          accept={INVOICE_ACCEPT}
          hidden
          aria-label="Choose invoice file"
          onChange={(e) => handleRowInvoiceChosen(e.target.files?.[0])}
        />
        <div className="table-wrap" style={{ marginTop: 12 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Asset tag</th>
                <th>Category</th>
                <th>Model</th>
                <th>Serial</th>
                <th>Status</th>
                <th>Allocated to</th>
                <th>Warranty</th>
                <th>Invoice</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {assets?.content.map((a) => (
                <Fragment key={a.id}>
                <tr>
                  <td>{a.assetTag}</td>
                  <td>{a.category}</td>
                  <td>{a.model ?? '—'}</td>
                  <td>{a.serialNumber ?? '—'}</td>
                  <td>
                    <StatusBadge status={a.status} />
                  </td>
                  <td>{a.allocatedTo ? a.allocatedTo.name : '—'}</td>
                  <td>
                    {a.warrantyStatus === 'NONE' ? (
                      '—'
                    ) : (
                      <>
                        <span className={`badge ${WARRANTY_BADGE[a.warrantyStatus]}`}>{WARRANTY_LABEL[a.warrantyStatus]}</span>
                        <div className="hint">
                          until {a.warrantyEndDate}
                          {a.warrantyVendor ? ` · ${a.warrantyVendor}` : ''}
                        </div>
                      </>
                    )}
                  </td>
                  <td>
                    {a.invoiceFileName ? (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleDownloadInvoice(a)} title={a.invoiceFileName}>
                        Download
                      </button>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="row-actions">
                    <button type="button" className="btn btn-secondary btn-sm" disabled={busyId === a.id} onClick={() => chooseInvoiceFor(a.id)}>
                      {a.invoiceFileName ? 'Replace invoice' : 'Upload invoice'}
                    </button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => startWarrantyEdit(a)}>
                      Warranty
                    </button>
                    {a.status === 'IN_REPAIR' && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={busyId === a.id}
                        onClick={() => handleMarkAvailable(a.id)}
                      >
                        Mark available
                      </button>
                    )}
                    {a.status !== 'RETIRED' && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={busyId === a.id}
                        onClick={() => handleRetire(a.id)}
                      >
                        Retire
                      </button>
                    )}
                  </td>
                </tr>
                {warrantyEditId === a.id && (
                  <tr>
                    <td colSpan={9}>
                      <div className="form-grid">
                        <div className="form-field">
                          <label htmlFor={`wm-${a.id}`}>Period (months) — leave blank to clear</label>
                          <input
                            id={`wm-${a.id}`}
                            type="number"
                            min="1"
                            step="1"
                            value={warrantyForm.months}
                            onChange={(e) => setWarrantyForm((f) => ({ ...f, months: e.target.value }))}
                          />
                        </div>
                        <div className="form-field">
                          <label htmlFor={`ws-${a.id}`}>Start date (blank = purchase date)</label>
                          <input
                            id={`ws-${a.id}`}
                            type="date"
                            value={warrantyForm.startDate}
                            onChange={(e) => setWarrantyForm((f) => ({ ...f, startDate: e.target.value }))}
                          />
                        </div>
                        <div className="form-field">
                          <label htmlFor={`wv-${a.id}`}>Provider</label>
                          <input
                            id={`wv-${a.id}`}
                            maxLength={200}
                            value={warrantyForm.vendor}
                            onChange={(e) => setWarrantyForm((f) => ({ ...f, vendor: e.target.value }))}
                          />
                        </div>
                      </div>
                      <div className="form-actions">
                        <button type="button" className="btn btn-sm" disabled={savingWarranty} onClick={() => handleSaveWarranty(a)}>
                          {savingWarranty ? 'Saving…' : 'Save warranty'}
                        </button>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setWarrantyEditId(null)}>
                          Cancel
                        </button>
                      </div>
                    </td>
                  </tr>
                )}
                </Fragment>
              ))}
            </tbody>
          </table>
          {assets && assets.content.length === 0 && <div className="empty-state">No assets match these filters.</div>}
        </div>
        {assets && (
          <Pagination page={page} totalPages={assets.totalPages} totalElements={assets.totalElements} onChange={loadAssets} />
        )}
      </div>
    </div>
  )
}
