// A fixed dropdown list, not a live catalog (unlike helpdeskCategories.ts's
// admin-editable one) -- ISO calling codes don't change, so there's no
// admin screen for this. Stored/transmitted as digits only, no leading
// "+" -- see Employee.phoneCountryCode's own doc comment on the backend.
// India is listed first and is every phone input's pre-selected default
// (this app already assumes an Indian deployment elsewhere, e.g. IFSC bank
// codes) -- the rest are common business destinations, alphabetical by
// country name after that.
export interface CountryCode {
  code: string
  country: string
}

export const COUNTRY_CODES: CountryCode[] = [
  { code: '91', country: 'India' },
  { code: '61', country: 'Australia' },
  { code: '973', country: 'Bahrain' },
  { code: '55', country: 'Brazil' },
  { code: '1', country: 'Canada' },
  { code: '86', country: 'China' },
  { code: '45', country: 'Denmark' },
  { code: '20', country: 'Egypt' },
  { code: '358', country: 'Finland' },
  { code: '33', country: 'France' },
  { code: '49', country: 'Germany' },
  { code: '62', country: 'Indonesia' },
  { code: '39', country: 'Italy' },
  { code: '81', country: 'Japan' },
  { code: '254', country: 'Kenya' },
  { code: '60', country: 'Malaysia' },
  { code: '52', country: 'Mexico' },
  { code: '31', country: 'Netherlands' },
  { code: '64', country: 'New Zealand' },
  { code: '234', country: 'Nigeria' },
  { code: '47', country: 'Norway' },
  { code: '968', country: 'Oman' },
  { code: '92', country: 'Pakistan' },
  { code: '63', country: 'Philippines' },
  { code: '974', country: 'Qatar' },
  { code: '7', country: 'Russia' },
  { code: '966', country: 'Saudi Arabia' },
  { code: '65', country: 'Singapore' },
  { code: '27', country: 'South Africa' },
  { code: '82', country: 'South Korea' },
  { code: '34', country: 'Spain' },
  { code: '94', country: 'Sri Lanka' },
  { code: '46', country: 'Sweden' },
  { code: '41', country: 'Switzerland' },
  { code: '66', country: 'Thailand' },
  { code: '90', country: 'Turkey' },
  { code: '971', country: 'UAE' },
  { code: '44', country: 'United Kingdom' },
  { code: '1', country: 'United States' },
  { code: '84', country: 'Vietnam' },
]
