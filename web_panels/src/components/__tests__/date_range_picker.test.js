import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import DateRangePicker from '../shared/DateRangePicker.vue';
import { addDateDuration, dateDuration, toDateTimeLocal } from '../../lib/dateTime';

describe('DateRangePicker kayıtlı süre', () => {
  it.each([
    ['2026-12-21T10:30', '2027-12-21T10:30', '1', 'years'],
    ['2026-12-21T10:30', '2027-03-21T10:30', '3', 'months'],
    ['2026-12-21T10:30', '2027-01-05T10:30', '15', 'days'],
  ])('kayıtlı %s – %s aralığını değişiklik yayınlamadan gösterir', (start, end, value, unit) => {
    const wrapper = mount(DateRangePicker, { props: { start, end } });
    expect(wrapper.find('input[type="number"]').element.value).toBe(value);
    expect(wrapper.find('select').element.value).toBe(unit);
    expect(wrapper.findAll('input[type="datetime-local"]')[1].element.value).toBe(end);
    expect(wrapper.emitted('update:end')).toBeUndefined();
    expect(wrapper.emitted('update:start')).toBeUndefined();
    wrapper.unmount();
  });

  it('aynı bileşende başka kayıt açılması tarihleri varsayılan 10 günle ezmez', async () => {
    const wrapper = mount(DateRangePicker, { props: { start: '2026-01-01T09:00', end: '2026-01-11T09:00' } });
    await wrapper.setProps({ start: '2026-12-21T09:00', end: '2027-12-21T09:00' });
    expect(wrapper.find('input[type="number"]').element.value).toBe('1');
    expect(wrapper.find('select').element.value).toBe('years');
    expect(wrapper.emitted('update:end')).toBeUndefined();
    await wrapper.setProps({ start: '', end: '' });
    expect(wrapper.findAll('input[type="datetime-local"]')[1].element.value).toBe('');
    wrapper.unmount();
  });

  it('başlangıç değişirse kayıtlı bir yıllık süreyi ve yerel saati korur', async () => {
    const wrapper = mount(DateRangePicker, { props: { start: '2026-12-21T09:30', end: '2027-12-21T09:30' } });
    await wrapper.find('input[type="datetime-local"]').setValue('2026-12-25T09:30');
    expect(wrapper.emitted('update:end').at(-1)).toEqual(['2027-12-25T09:30']);
    wrapper.unmount();
  });

  it('süreyi değiştirip yeniden açınca kaydedilen aralığı gösterir', async () => {
    const wrapper = mount(DateRangePicker, { props: { start: '2026-12-21T09:30', end: '2026-12-31T09:30' } });
    await wrapper.find('input[type="number"]').setValue('1');
    await wrapper.find('select').setValue('years');
    const end = wrapper.emitted('update:end').at(-1)[0];
    wrapper.unmount();
    const reopened = mount(DateRangePicker, { props: { start: '2026-12-21T09:30', end } });
    expect(reopened.find('select').element.value).toBe('years');
    expect(reopened.find('input[type="number"]').element.value).toBe('1');
    reopened.unmount();
  });

  it('API tarihini açıp kaydetmek aynı anı korur; gün hesabı UTC saatine kaymaz', () => {
    const value = '2026-12-21T09:30:00+03:00';
    expect(new Date(toDateTimeLocal(value)).toISOString()).toBe(new Date(value).toISOString());
    expect(addDateDuration('2026-12-21T09:30', 10, 'days')).toBe('2026-12-31T09:30');
    expect(dateDuration('2024-02-01T09:30', '2024-03-01T09:30')).toEqual({ value: 1, unit: 'months' });
    expect(dateDuration('2026-12-21T09:30', '2026-12-31T06:30')).toEqual({ value: 9.875, unit: 'days' });
  });
});
