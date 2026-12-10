import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  changeMyPassword,
  myProfile,
  myProfileCompleteness,
  submitProfileChangeRequest,
  updateMyContactDetails,
  updateMyEmergencyContacts,
  updateMyPersonalDetails,
} from '../../api/profile'
import { getErrorMessage } from '../../api/client'
import type { EmergencyContactRelation, EmployeeResponse, MyCompleteness, ProfileFieldKey } from '../../api/types'
import { removeMyPhoto, uploadMyPhoto, usePhotoVersion } from '../../api/photos'
import { Alert } from '../../components/Alert'
import { Avatar } from '../../components/Avatar'
import { squareJpeg } from '../../utils/image'
import { EmployeeChangeHistory } from '../../components/EmployeeChangeHistory'
import { COUNTRY_CODES } from '../../utils/countryCodes'

// Pre-selected for a blank/new phone field -- this app already assumes an
// Indian deployment elsewhere (IFSC bank codes), same default
// EmployeeService.create() falls back to server-side when none is sent.
const DEFAULT_COUNTRY_CODE = '91'

/**
 * The employee's own "fill in the rest of my profile" page -- everything
 * here is a field EssProfileController exposes as safe for an employee to
 * edit themselves without HR involved (contact info, personal details, password). Department, designation, manager, job grade,
 * employment type, location, team, and cost center are deliberately NOT
 * editable here and never will be -- those drive approval chains, payroll,
 * and compliance reporting, so HR sets and changes them from
 * AdminEmployeesPage instead (changeAssignment()/updateEmploymentDetails()
 * there). Date of birth is shown read-only for the same reason -- it feeds
 * statutory registers (see StatutoryRegisterService) and isn't safe to let
 * an employee freely self-edit; contact HR to correct it.
 */
export function EssProfilePage() {
  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoMessage, setPhotoMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null)
  const [profile, setProfile] = useState<EmployeeResponse | null>(null)
  const hasPhoto = usePhotoVersion(profile?.id) !== undefined
  const [loadError, setLoadError] = useState<string | null>(null)
  const [completeness, setCompleteness] = useState<MyCompleteness | null>(null)

  const [phoneCountryCode, setPhoneCountryCode] = useState(DEFAULT_COUNTRY_CODE)
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [bankAccountNumber, setBankAccountNumber] = useState('')
  const [bankName, setBankName] = useState('')
  const [bankIfscCode, setBankIfscCode] = useState('')
  const [bankBranch, setBankBranch] = useState('')
  const [editingBank, setEditingBank] = useState(false)
  const [bankError, setBankError] = useState<string | null>(null)
  const [bankSuccess, setBankSuccess] = useState<string | null>(null)
  const [savingBank, setSavingBank] = useState(false)
  const [contactError, setContactError] = useState<string | null>(null)
  const [contactSuccess, setContactSuccess] = useState<string | null>(null)
  const [savingContact, setSavingContact] = useState(false)

  const [gender, setGender] = useState('')
  const [maritalStatus, setMaritalStatus] = useState('')
  const [personalError, setPersonalError] = useState<string | null>(null)
  const [personalSuccess, setPersonalSuccess] = useState<string | null>(null)
  const [savingPersonal, setSavingPersonal] = useState(false)


  const [primaryContactName, setPrimaryContactName] = useState('')
  const [primaryContactCountryCode, setPrimaryContactCountryCode] = useState(DEFAULT_COUNTRY_CODE)
  const [primaryContactPhone, setPrimaryContactPhone] = useState('')
  const [primaryContactRelation, setPrimaryContactRelation] = useState<EmergencyContactRelation | ''>('')
  const [secondaryContactName, setSecondaryContactName] = useState('')
  const [secondaryContactCountryCode, setSecondaryContactCountryCode] = useState(DEFAULT_COUNTRY_CODE)
  const [secondaryContactPhone, setSecondaryContactPhone] = useState('')
  const [secondaryContactRelation, setSecondaryContactRelation] = useState<EmergencyContactRelation | ''>('')
  const [emergencyError, setEmergencyError] = useState<string | null>(null)
  const [emergencySuccess, setEmergencySuccess] = useState<string | null>(null)
  const [savingEmergency, setSavingEmergency] = useState(false)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null)
  const [savingPassword, setSavingPassword] = useState(false)

  useEffect(() => {
    myProfile()
      .then((p) => {
        setProfile(p)
        setPhoneCountryCode(p.phoneCountryCode ?? DEFAULT_COUNTRY_CODE)
        setPhone(p.phone ?? '')
        setBankAccountNumber(p.bankAccountNumber ?? '')
        setBankName(p.bankName ?? '')
        setBankIfscCode(p.bankIfscCode ?? '')
        setBankBranch(p.bankBranch ?? '')
        setAddress(p.address ?? '')
        setGender(p.gender ?? '')
        setMaritalStatus(p.maritalStatus ?? '')
        setPrimaryContactName(p.primaryEmergencyContactName ?? '')
        setPrimaryContactCountryCode(p.primaryEmergencyContactCountryCode ?? DEFAULT_COUNTRY_CODE)
        setPrimaryContactPhone(p.primaryEmergencyContactPhone ?? '')
        setPrimaryContactRelation(p.primaryEmergencyContactRelation ?? '')
        setSecondaryContactName(p.secondaryEmergencyContactName ?? '')
        setSecondaryContactCountryCode(p.secondaryEmergencyContactCountryCode ?? DEFAULT_COUNTRY_CODE)
        setSecondaryContactPhone(p.secondaryEmergencyContactPhone ?? '')
        setSecondaryContactRelation(p.secondaryEmergencyContactRelation ?? '')
      })
      .catch((err) => setLoadError(getErrorMessage(err)))
    myProfileCompleteness()
      .then(setCompleteness)
      .catch(() => setCompleteness(null))
  }, [])

  async function handleContactSubmit(e: FormEvent) {
    e.preventDefault()
    setContactError(null)
    setContactSuccess(null)
    setSavingContact(true)
    try {
      const updated = await updateMyContactDetails({
        phoneCountryCode: phone.trim() ? phoneCountryCode : null,
        phone: phone.trim() || null,
        address: address.trim() || null,
      })
      setProfile(updated)
      setContactSuccess('Contact details saved.')
    } catch (err) {
      setContactError(getErrorMessage(err))
    } finally {
      setSavingContact(false)
    }
  }

  async function handlePersonalSubmit(e: FormEvent) {
    e.preventDefault()
    setPersonalError(null)
    setPersonalSuccess(null)
    setSavingPersonal(true)
    try {
      const updated = await updateMyPersonalDetails({ gender: gender || null, maritalStatus: maritalStatus || null })
      setProfile(updated)
      setPersonalSuccess('Personal details saved.')
    } catch (err) {
      setPersonalError(getErrorMessage(err))
    } finally {
      setSavingPersonal(false)
    }
  }

  function resetBankForm() {
    setBankAccountNumber(profile?.bankAccountNumber ?? '')
    setBankName(profile?.bankName ?? '')
    setBankIfscCode(profile?.bankIfscCode ?? '')
    setBankBranch(profile?.bankBranch ?? '')
  }

  // Bank details drive payroll payouts: employees can see them, but a change
  // is never applied straight away. It goes to HR as a profile change request
  // (see ProfileChangeRequestService) and only the differing fields are sent.
  async function handleBankSubmit(e: FormEvent) {
    e.preventDefault()
    setBankError(null)
    setBankSuccess(null)
    if (!profile) return
    const wanted: [ProfileFieldKey, string, string | null][] = [
      ['BANK_ACCOUNT_NUMBER', bankAccountNumber.trim(), profile.bankAccountNumber],
      ['BANK_NAME', bankName.trim(), profile.bankName],
      ['BANK_IFSC_CODE', bankIfscCode.trim(), profile.bankIfscCode],
      ['BANK_BRANCH', bankBranch.trim(), profile.bankBranch],
    ]
    const changes: Partial<Record<ProfileFieldKey, string>> = {}
    for (const [key, value, current] of wanted) {
      if (value && value !== (current ?? '')) changes[key] = value
    }
    if (Object.keys(changes).length === 0) {
      setBankError('Change at least one bank detail before submitting.')
      return
    }
    setSavingBank(true)
    try {
      await submitProfileChangeRequest(changes, null)
      setBankSuccess('Sent to HR for approval. Your bank details stay as they are until it is approved.')
      setEditingBank(false)
      resetBankForm()
    } catch (err) {
      setBankError(getErrorMessage(err))
    } finally {
      setSavingBank(false)
    }
  }

  async function handleEmergencyContactsSubmit(e: FormEvent) {
    e.preventDefault()
    setEmergencyError(null)
    setEmergencySuccess(null)
    setSavingEmergency(true)
    try {
      const updated = await updateMyEmergencyContacts({
        primaryContactName: primaryContactName.trim() || null,
        primaryContactCountryCode: primaryContactPhone.trim() ? primaryContactCountryCode : null,
        primaryContactPhone: primaryContactPhone.trim() || null,
        primaryContactRelation: primaryContactRelation || null,
        secondaryContactName: secondaryContactName.trim() || null,
        secondaryContactCountryCode: secondaryContactPhone.trim() ? secondaryContactCountryCode : null,
        secondaryContactPhone: secondaryContactPhone.trim() || null,
        secondaryContactRelation: secondaryContactRelation || null,
      })
      setProfile(updated)
      setEmergencySuccess('Emergency contacts saved.')
    } catch (err) {
      setEmergencyError(getErrorMessage(err))
    } finally {
      setSavingEmergency(false)
    }
  }

  async function handlePasswordSubmit(e: FormEvent) {
    e.preventDefault()
    setPasswordError(null)
    setPasswordSuccess(null)
    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match')
      return
    }
    setSavingPassword(true)
    try {
      await changeMyPassword({ currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setPasswordSuccess('Password changed.')
    } catch (err) {
      setPasswordError(getErrorMessage(err))
    } finally {
      setSavingPassword(false)
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>My Profile</h1>
        <p>Keep your contact and personal details current; bank details can be viewed here and changed through an HR-approved request. Anything marked read-only is set by HR — reach out to them to change it.</p>
      </div>

      {loadError && <Alert kind="error">{loadError}</Alert>}

      <div className="card">
        <h2>Profile photo</h2>
        {photoMessage && <Alert kind={photoMessage.kind}>{photoMessage.text}</Alert>}
        <div className="profile-photo-card">
          <Avatar className="profile-photo-preview" employeeId={profile?.id} name={profile?.name} size="full" />
          <div>
            <p className="hint" style={{ margin: 0 }}>
              Shown in the organization tree and next to your name. A square picture works best; it is cropped and shrunk automatically.
            </p>
            <div className="profile-photo-actions">
              <label className="btn btn-sm" style={{ cursor: photoBusy ? 'wait' : 'pointer' }}>
                {photoBusy ? 'Working…' : hasPhoto ? 'Change photo' : 'Upload photo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  disabled={photoBusy}
                  onChange={async (e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ''
                    if (!file) return
                    setPhotoMessage(null)
                    setPhotoBusy(true)
                    try {
                      await uploadMyPhoto(await squareJpeg(file), await squareJpeg(file, 96, 0.8))
                      setPhotoMessage({ kind: 'success', text: 'Photo updated.' })
                    } catch (err) {
                      setPhotoMessage({ kind: 'error', text: getErrorMessage(err) || 'Could not use that image.' })
                    } finally {
                      setPhotoBusy(false)
                    }
                  }}
                />
              </label>
              {hasPhoto && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={photoBusy}
                  onClick={async () => {
                    setPhotoMessage(null)
                    setPhotoBusy(true)
                    try {
                      await removeMyPhoto()
                      setPhotoMessage({ kind: 'success', text: 'Photo removed.' })
                    } catch (err) {
                      setPhotoMessage({ kind: 'error', text: getErrorMessage(err) })
                    } finally {
                      setPhotoBusy(false)
                    }
                  }}
                >
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {completeness && (
        <div className="card completeness-card">
          <h2>Profile completeness</h2>
          <div className="completeness-body">
            <div
              className="completeness-ring"
              role="progressbar"
              aria-label="Profile completeness"
              aria-valuenow={completeness.score}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <svg viewBox="0 0 120 120" width="120" height="120">
                <circle className="completeness-ring-track" cx="60" cy="60" r="52" />
                <circle
                  className={`completeness-ring-fill ${completeness.score >= 80 ? 'good' : completeness.score >= 50 ? 'ok' : 'low'}`}
                  cx="60"
                  cy="60"
                  r="52"
                  pathLength={100}
                  strokeDasharray={`${completeness.score} 100`}
                  transform="rotate(-90 60 60)"
                />
              </svg>
              <span className="completeness-ring-label">{completeness.score}%</span>
            </div>
            <div className="completeness-text">
              {completeness.missing.length === 0 ? (
                <p className="hint">Your profile is complete. Thank you!</p>
              ) : (
                <p className="hint">
                  Still missing: {completeness.missing.map((m) => m.label).join(', ')}.
                  {completeness.missing.some((m) => m.owner === 'HR') && ' Items set by HR will be filled in by them.'}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {profile && (
        <div className="card">
          <h2>About you</h2>
          <div className="form-grid">
            <div className="detail-field">
              <span className="detail-label">Employee code</span>
              <span className="detail-value">{profile.employeeCode}</span>
            </div>
            <div className="detail-field">
              <span className="detail-label">Name</span>
              <span className="detail-value">{profile.name}</span>
            </div>
            <div className="detail-field">
              <span className="detail-label">Email</span>
              <span className="detail-value">{profile.email}</span>
            </div>
            <div className="detail-field">
              <span className="detail-label">Date of birth</span>
              <span className="detail-value">{profile.dateOfBirth ?? '—'}</span>
            </div>
            <div className="detail-field">
              <span className="detail-label">Date of joining</span>
              <span className="detail-value">{profile.dateOfJoining ?? '—'}</span>
            </div>
            <div className="detail-field">
              <span className="detail-label">Department</span>
              <span className="detail-value">{profile.department ?? '—'}</span>
            </div>
            <div className="detail-field">
              <span className="detail-label">Designation</span>
              <span className="detail-value">{profile.designation ?? '—'}</span>
            </div>
            <div className="detail-field">
              <span className="detail-label">Manager</span>
              <span className="detail-value">{profile.managerName ?? '—'}</span>
            </div>
            <div className="detail-field">
              <span className="detail-label">Employment type</span>
              <span className="detail-value">{profile.employmentType ?? '—'}</span>
            </div>
            <div className="detail-field">
              <span className="detail-label">Location</span>
              <span className="detail-value">{profile.location ?? '—'}</span>
            </div>
          </div>
        </div>
      )}

      <div className="card">
        <h2>Contact details</h2>
        {contactError && <Alert kind="error">{contactError}</Alert>}
        {contactSuccess && <Alert kind="success">{contactSuccess}</Alert>}
        <form onSubmit={handleContactSubmit}>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="essPhone">Phone</label>
              <div className="phone-input-group">
                <select
                  id="essPhoneCountryCode"
                  aria-label="Country code"
                  value={phoneCountryCode}
                  onChange={(e) => setPhoneCountryCode(e.target.value)}
                >
                  {COUNTRY_CODES.map((c) => (
                    <option key={`${c.code}-${c.country}`} value={c.code}>
                      +{c.code} {c.country}
                    </option>
                  ))}
                </select>
                <input
                  id="essPhone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/[^0-9]/g, '').slice(0, 10))}
                  inputMode="numeric"
                  pattern="^[0-9]{10}$"
                  maxLength={10}
                  title="Exactly 10 digits"
                />
              </div>
              <p className="hint">Leave blank to clear. Must be exactly 10 digits.</p>
            </div>
            <div className="form-field">
              <label htmlFor="essAddress">Address</label>
              <input id="essAddress" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={255} />
            </div>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn" disabled={savingContact}>
              {savingContact ? 'Saving…' : 'Save contact details'}
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <h2>Personal details</h2>
        {personalError && <Alert kind="error">{personalError}</Alert>}
        {personalSuccess && <Alert kind="success">{personalSuccess}</Alert>}
        <form onSubmit={handlePersonalSubmit}>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="essGender">Gender</label>
              <select id="essGender" value={gender} onChange={(e) => setGender(e.target.value)}>
                <option value="">Prefer not to say / not set</option>
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
                <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="essMaritalStatus">Marital status</label>
              <select id="essMaritalStatus" value={maritalStatus} onChange={(e) => setMaritalStatus(e.target.value)}>
                <option value="">Not set</option>
                <option value="SINGLE">Single</option>
                <option value="MARRIED">Married</option>
                <option value="DIVORCED">Divorced</option>
                <option value="WIDOWED">Widowed</option>
                <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
              </select>
            </div>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn" disabled={savingPersonal}>
              {savingPersonal ? 'Saving…' : 'Save personal details'}
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <h2>Bank details</h2>
        <p className="hint">
          You can view your bank details here. To change them, submit a request &mdash; HR reviews it before it takes effect.{' '}
          <Link to="/ess/profile-changes">Track your requests &rarr;</Link>
        </p>
        {bankError && <Alert kind="error">{bankError}</Alert>}
        {bankSuccess && <Alert kind="success">{bankSuccess}</Alert>}
        <form onSubmit={handleBankSubmit}>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="essBankAccountNumber">Account number</label>
              <input
                id="essBankAccountNumber"
                value={bankAccountNumber}
                onChange={(e) => setBankAccountNumber(e.target.value)}
                readOnly={!editingBank}
                pattern="^[0-9]{6,20}$"
                maxLength={20}
                title="6-20 digits"
              />
            </div>
            <div className="form-field">
              <label htmlFor="essBankName">Bank name</label>
              <input id="essBankName" value={bankName} onChange={(e) => setBankName(e.target.value)} readOnly={!editingBank} maxLength={150} />
            </div>
            <div className="form-field">
              <label htmlFor="essBankIfscCode">IFSC code</label>
              <input
                id="essBankIfscCode"
                value={bankIfscCode}
                onChange={(e) => setBankIfscCode(e.target.value.toUpperCase())}
                readOnly={!editingBank}
                pattern="^[A-Z]{4}0[A-Z0-9]{6}$"
                maxLength={11}
                title="11 characters: 4 letters, a literal 0, then 6 alphanumerics"
              />
            </div>
            <div className="form-field">
              <label htmlFor="essBankBranch">Branch</label>
              <input id="essBankBranch" value={bankBranch} onChange={(e) => setBankBranch(e.target.value)} readOnly={!editingBank} maxLength={150} />
            </div>
          </div>
          <div className="form-actions">
            {editingBank ? (
              <>
                <button type="submit" className="btn" disabled={savingBank}>
                  {savingBank ? 'Submitting…' : 'Submit for HR approval'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={savingBank}
                  onClick={() => {
                    setEditingBank(false)
                    setBankError(null)
                    resetBankForm()
                  }}
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setBankSuccess(null)
                  setEditingBank(true)
                }}
              >
                Request change
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="card">
        <h2>Emergency contacts</h2>
        <p className="hint">Who should we call in an emergency? You can provide up to two contacts.</p>
        {emergencyError && <Alert kind="error">{emergencyError}</Alert>}
        {emergencySuccess && <Alert kind="success">{emergencySuccess}</Alert>}
        <form onSubmit={handleEmergencyContactsSubmit}>
          <h3>Primary contact</h3>
          <div className="form-grid form-grid-contact">
            <div className="form-field">
              <label htmlFor="essPrimaryContactName">Name</label>
              <input
                id="essPrimaryContactName"
                value={primaryContactName}
                onChange={(e) => setPrimaryContactName(e.target.value)}
                maxLength={150}
              />
            </div>
            <div className="form-field">
              <label htmlFor="essPrimaryContactPhone">Phone</label>
              <div className="phone-input-group">
                <select
                  id="essPrimaryContactCountryCode"
                  aria-label="Country code"
                  value={primaryContactCountryCode}
                  onChange={(e) => setPrimaryContactCountryCode(e.target.value)}
                >
                  {COUNTRY_CODES.map((c) => (
                    <option key={`${c.code}-${c.country}`} value={c.code}>
                      +{c.code} {c.country}
                    </option>
                  ))}
                </select>
                <input
                  id="essPrimaryContactPhone"
                  value={primaryContactPhone}
                  onChange={(e) => setPrimaryContactPhone(e.target.value.replace(/[^0-9]/g, '').slice(0, 10))}
                  inputMode="numeric"
                  pattern="^[0-9]{10}$"
                  maxLength={10}
                  title="Exactly 10 digits"
                />
              </div>
            </div>
            <div className="form-field form-field-narrow">
              <label htmlFor="essPrimaryContactRelation">Relation</label>
              <select
                id="essPrimaryContactRelation"
                value={primaryContactRelation}
                onChange={(e) => setPrimaryContactRelation(e.target.value as EmergencyContactRelation | '')}
              >
                <option value="">Not set</option>
                <option value="SPOUSE">Spouse</option>
                <option value="PARENT">Parent</option>
                <option value="CHILD">Child</option>
                <option value="SIBLING">Sibling</option>
                <option value="RELATIVE">Other relative</option>
                <option value="FRIEND">Friend</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
          </div>

          <h3>Secondary contact</h3>
          <div className="form-grid form-grid-contact">
            <div className="form-field">
              <label htmlFor="essSecondaryContactName">Name</label>
              <input
                id="essSecondaryContactName"
                value={secondaryContactName}
                onChange={(e) => setSecondaryContactName(e.target.value)}
                maxLength={150}
              />
            </div>
            <div className="form-field">
              <label htmlFor="essSecondaryContactPhone">Phone</label>
              <div className="phone-input-group">
                <select
                  id="essSecondaryContactCountryCode"
                  aria-label="Country code"
                  value={secondaryContactCountryCode}
                  onChange={(e) => setSecondaryContactCountryCode(e.target.value)}
                >
                  {COUNTRY_CODES.map((c) => (
                    <option key={`${c.code}-${c.country}`} value={c.code}>
                      +{c.code} {c.country}
                    </option>
                  ))}
                </select>
                <input
                  id="essSecondaryContactPhone"
                  value={secondaryContactPhone}
                  onChange={(e) => setSecondaryContactPhone(e.target.value.replace(/[^0-9]/g, '').slice(0, 10))}
                  inputMode="numeric"
                  pattern="^[0-9]{10}$"
                  maxLength={10}
                  title="Exactly 10 digits"
                />
              </div>
            </div>
            <div className="form-field form-field-narrow">
              <label htmlFor="essSecondaryContactRelation">Relation</label>
              <select
                id="essSecondaryContactRelation"
                value={secondaryContactRelation}
                onChange={(e) => setSecondaryContactRelation(e.target.value as EmergencyContactRelation | '')}
              >
                <option value="">Not set</option>
                <option value="SPOUSE">Spouse</option>
                <option value="PARENT">Parent</option>
                <option value="CHILD">Child</option>
                <option value="SIBLING">Sibling</option>
                <option value="RELATIVE">Other relative</option>
                <option value="FRIEND">Friend</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
          </div>

          <div className="form-actions">
            <button type="submit" className="btn" disabled={savingEmergency}>
              {savingEmergency ? 'Saving…' : 'Save emergency contacts'}
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <h2>Change password</h2>
        {passwordError && <Alert kind="error">{passwordError}</Alert>}
        {passwordSuccess && <Alert kind="success">{passwordSuccess}</Alert>}
        <form onSubmit={handlePasswordSubmit}>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="essCurrentPassword">Current password</label>
              <input
                id="essCurrentPassword"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="essNewPassword">New password</label>
              <input
                id="essNewPassword"
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
              <p className="hint">
                8-100 characters, including an uppercase letter, a lowercase letter, a digit, and a special
                character.
              </p>
            </div>
            <div className="form-field">
              <label htmlFor="essConfirmNewPassword">Confirm new password</label>
              <input
                id="essConfirmNewPassword"
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn" disabled={savingPassword}>
              {savingPassword ? 'Changing…' : 'Change password'}
            </button>
          </div>
        </form>
      </div>

      <EmployeeChangeHistory title="My change history" />
    </div>
  )
}
