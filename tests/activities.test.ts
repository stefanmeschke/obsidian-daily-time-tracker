import { describe, expect, test } from 'vitest';
import { validateName } from '../src/activities';

const activities = [
	{ id: '1', name: 'Support' },
	{ id: '2', name: 'Meetings' },
];

describe('validateName', () => {
	test('trims the name', () => {
		expect(validateName('  Review ', activities)).toEqual({
			name: 'Review',
		});
	});

	test.each(['', '   '])('rejects the empty name "%s"', (input) => {
		expect(validateName(input, activities)).toHaveProperty('error');
	});

	test('rejects a taken name, ignoring case and whitespace', () => {
		expect(validateName(' support ', activities)).toHaveProperty('error');
		expect(validateName('MEETINGS', activities, '1')).toHaveProperty(
			'error',
		);
	});

	test('lets an activity change the case of its own name', () => {
		expect(validateName('SUPPORT', activities, '1')).toEqual({
			name: 'SUPPORT',
		});
	});
});
