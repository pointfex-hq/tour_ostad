'use client';

import { useLanguage } from '@/components/language-provider';

type DurationRangeFieldsProps = {
  idPrefix: string;
  min: string;
  max: string;
  onMinChange: (value: string) => void;
  onMaxChange: (value: string) => void;
};

export function DurationRangeFields({
  idPrefix,
  min,
  max,
  onMinChange,
  onMaxChange,
}: DurationRangeFieldsProps) {
  const { t } = useLanguage();

  return (
    <div className="duration-range-fields">
      <label htmlFor={`${idPrefix}-min`}>
        {t('Min days')}
        <input
          id={`${idPrefix}-min`}
          type="number"
          min="1"
          max={max || '90'}
          value={min}
          onChange={(event) => onMinChange(event.target.value)}
        />
      </label>
      <label htmlFor={`${idPrefix}-max`}>
        {t('Max days')}
        <input
          id={`${idPrefix}-max`}
          type="number"
          min={min || '1'}
          max="90"
          value={max}
          onChange={(event) => onMaxChange(event.target.value)}
        />
      </label>
    </div>
  );
}
