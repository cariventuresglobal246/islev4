import { describe, expect, it } from 'vitest';
import { getActivityImageSlides, getActivityMapDestination } from './ActivityImageSlider';

describe('activity map destination', () => {
  it('anchors Harrison’s Cave in Barbados regardless of a generic meeting point', () => {
    const activity = {
      title: "Harrison's Cave Tram Tour",
      country: 'Barbados',
      meeting_point_text: 'Cave Visitor Centre',
      cover_image_url: 'https://example.com/cave.jpg',
    };
    expect(getActivityMapDestination(activity)).toBe("Harrison's Cave Eco-Adventure Park, Barbados");
    expect(getActivityImageSlides({ activity, country: 'Barbados' })[0].destination)
      .toBe("Harrison's Cave Eco-Adventure Park, Barbados");
  });

  it('uses the registered activity title and country for other attractions', () => {
    expect(getActivityMapDestination({
      title: 'Rainforest Nature Hike',
      country: 'Martinique',
      meeting_point_text: 'Visitor Centre',
    })).toBe('Rainforest Nature Hike, Martinique');
  });
});
