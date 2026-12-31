import { describe, expect, test } from 'vitest';
import {
	type Activity,
	activeActivities,
	addActivity,
	removeActivity,
	validateName,
} from '../src/activities';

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

describe('removed activities', () => {
	const removed: Activity[] = [
		{ id: '1', name: 'Support' },
		{ id: '2', name: 'Meetings', archived: true },
		{ id: '3', name: 'Review' },
	];

	test('removing archives the activity and keeps the others', () => {
		const result = removeActivity(activities, '1');

		expect(result).toEqual([
			{ id: '1', name: 'Support', archived: true },
			{ id: '2', name: 'Meetings' },
		]);
		expect(activeActivities(result)).toEqual([
			{ id: '2', name: 'Meetings' },
		]);
	});

	test('a removed name can be added again', () => {
		expect(validateName('meetings', removed)).toEqual({ name: 'meetings' });
	});

	test('adding a removed name restores it at the end under the new spelling', () => {
		expect(addActivity(' meetings ', removed, () => 'new')).toEqual({
			activities: [
				{ id: '1', name: 'Support' },
				{ id: '3', name: 'Review' },
				{ id: '2', name: 'meetings' },
			],
		});
	});

	test('adding a new name creates an activity with a new id', () => {
		expect(addActivity('Planning', removed, () => 'new')).toEqual({
			activities: [...removed, { id: 'new', name: 'Planning' }],
		});
	});

	test('adding rejects an active name and an empty name', () => {
		expect(addActivity('support', removed, () => 'new')).toHaveProperty(
			'error',
		);
		expect(addActivity(' ', removed, () => 'new')).toHaveProperty('error');
	});

	test('a rename cannot take the name of a removed activity', () => {
		expect(validateName('Meetings', removed, '1')).toEqual({
			error: 'A removed activity has this name. Add it again to restore it.',
		});
	});
});
