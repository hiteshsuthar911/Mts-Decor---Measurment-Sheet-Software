import { detectUnitForCategory } from './categories';

export const createEmptyItem = (unit = 'SFT') => ({
  id: `item-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
  remark: '',
  unit,
  quantity: '',
  length: '',
  height: '',
  rate: '',
  isLess: false
});

export const createEmptyArea = (category = 'Floor Tiles', explicitUnit = null) => {
  const safeCategory = (typeof category === 'string' && category) ? category : 'Floor Tiles';
  const unit = explicitUnit || detectUnitForCategory(safeCategory);
  return {
    id: `area-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
    floor: '',
    flat: '',
    room: '',
    parentCategory: safeCategory,
    customParentCategory: '',
    descriptionHeader: '',
    items: [createEmptyItem(unit)]
  };
};

export const BLANK_PROJECT = {
  header: {
    contractorName: '',
    clientName: '',
    projectName: '',
    sheetNo: '',
    date: '',
    checkedBy: '',
    notes: ''
  },
  settings: {
    billingMode: false,
    currencySymbol: '₹',
    taxPercent: 0,
  },
  areas: [createEmptyArea()]
};

// Aliased to BLANK_PROJECT so no mock dummy data is ever loaded
export const SAMPLE_PROJECT = BLANK_PROJECT;
