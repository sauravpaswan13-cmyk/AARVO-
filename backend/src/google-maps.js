function extractComponent(components, types) {
  if (!Array.isArray(components)) return '';
  for (const t of types) {
    const match = components.find((c) => Array.isArray(c.types) && c.types.includes(t));
    if (match?.long_name) return String(match.long_name).trim();
  }
  return '';
}

export function parseGoogleGeocodeResult(result) {
  if (!result || typeof result !== 'object') return null;
  const comps = Array.isArray(result.address_components) ? result.address_components : [];
  const streetNum = extractComponent(comps, ['street_number']);
  const premise = extractComponent(comps, ['premise', 'subpremise']);
  const route = extractComponent(comps, ['route']);
  const sublocality = extractComponent(comps, [
    'sublocality_level_2',
    'sublocality_level_1',
    'sublocality',
    'neighborhood',
  ]);
  const city =
    extractComponent(comps, ['locality', 'administrative_area_level_2', 'postal_town']) || '';
  const state = extractComponent(comps, ['administrative_area_level_1']) || '';
  const postalCode = extractComponent(comps, ['postal_code']).replace(/\D/g, '').slice(0, 6);

  const line1Parts = [premise, streetNum, route].filter(Boolean);
  const formattedAddress = String(result.formatted_address || '').trim();
  const line1 =
    line1Parts.join(' ').trim() ||
    sublocality ||
    formattedAddress.split(',').slice(0, 2).join(', ').trim();

  const loc = result.geometry?.location || {};
  return {
    formattedAddress,
    line1,
    line2: sublocality && !line1.includes(sublocality) ? sublocality : '',
    city,
    state,
    postalCode,
    lat: typeof loc.lat === 'number' ? loc.lat : null,
    lng: typeof loc.lng === 'number' ? loc.lng : null,
  };
}

export function parseNominatimGeocodeResult(result) {
  if (!result || typeof result !== 'object') return null;
  const addr = result.address && typeof result.address === 'object' ? result.address : {};
  const houseNumber = String(addr.house_number || addr.building || '').trim();
  const road = String(addr.road || addr.pedestrian || addr.residential || addr.footway || '').trim();
  const sublocality = String(
    addr.suburb ||
      addr.neighbourhood ||
      addr.quarter ||
      addr.locality ||
      addr.village ||
      addr.hamlet ||
      ''
  ).trim();
  const city = String(
    addr.city ||
      addr.town ||
      addr.state_district ||
      addr.county ||
      addr.village ||
      ''
  ).trim();
  const state = String(addr.state || '').trim();
  const postalCode = String(addr.postcode || '').replace(/\D/g, '').slice(0, 6);
  const formattedAddress = String(result.display_name || '').trim();

  const line1Parts = [houseNumber, road].filter(Boolean);
  const line1 =
    line1Parts.join(' ').trim() ||
    sublocality ||
    formattedAddress.split(',').slice(0, 2).join(', ').trim();

  const latNum = Number(result.lat);
  const lngNum = Number(result.lon);

  return {
    formattedAddress,
    line1,
    line2: sublocality && !line1.includes(sublocality) ? sublocality : '',
    city,
    state,
    postalCode,
    lat: Number.isFinite(latNum) ? latNum : null,
    lng: Number.isFinite(lngNum) ? lngNum : null,
  };
}

async function geocodeWithNominatim({ lat, lng, address }) {
  const url = new URL(
    lat !== null && lng !== null
      ? 'https://nominatim.openstreetmap.org/reverse'
      : 'https://nominatim.openstreetmap.org/search'
  );
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('addressdetails', '1');
  url.searchParams.set('accept-language', 'en');

  if (lat !== null && lng !== null) {
    url.searchParams.set('lat', String(lat));
    url.searchParams.set('lon', String(lng));
    url.searchParams.set('zoom', '18');
  } else {
    url.searchParams.set('q', address.slice(0, 240));
    url.searchParams.set('countrycodes', 'in');
    url.searchParams.set('limit', '1');
  }

  const upstream = await fetch(url.toString(), {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'AARVO-Marketplace/1.0 (support@aarvo.in)',
    },
  });
  if (!upstream.ok) {
    return { status: upstream.status, found: false };
  }

  const payload = await upstream.json().catch(() => null);
  const first = Array.isArray(payload) ? payload[0] : payload;
  if (!first || first.error) {
    return { status: 200, found: false };
  }

  const parsed = parseNominatimGeocodeResult(first);
  if (!parsed) {
    return { status: 200, found: false };
  }

  return {
    status: 200,
    found: true,
    provider: 'osm_nominatim',
    ...parsed,
  };
}

export async function registerGoogleMapsRoutes({ app }) {
  if (!app) return;

  app.get('/v1/maps/geocode', async (request, reply) => {
    const apiKey = String(
      process.env.GOOGLE_MAPS_API_KEY ||
        process.env.MAPS_API_KEY ||
        process.env.VITE_GOOGLE_MAPS_API_KEY ||
        ''
    ).trim();

    const latRaw = request.query?.lat;
    const lngRaw = request.query?.lng;
    const addressRaw = String(request.query?.address || '').trim();

    let parsedLat = null;
    let parsedLng = null;

    if (latRaw !== undefined && lngRaw !== undefined && latRaw !== '' && lngRaw !== '') {
      const lat = Number(latRaw);
      const lng = Number(lngRaw);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        return reply.code(400).send({ error: 'INVALID_COORDINATES' });
      }
      parsedLat = lat;
      parsedLng = lng;
    } else if (!addressRaw) {
      return reply.code(400).send({ error: 'MISSING_LOCATION_QUERY' });
    }

    // Free OpenStreetMap Nominatim geocoding when Google Maps API key is not configured
    if (!apiKey) {
      try {
        const osmRes = await geocodeWithNominatim({
          lat: parsedLat,
          lng: parsedLng,
          address: addressRaw,
        });
        if (!osmRes.found) {
          return {
            found: false,
            provider: 'osm_nominatim',
            formattedAddress: '',
            line1: '',
            line2: '',
            city: '',
            state: '',
            postalCode: '',
            lat: null,
            lng: null,
          };
        }
        return osmRes;
      } catch (err) {
        return reply.code(502).send({
          error: 'GEOCODE_UPSTREAM_ERROR',
          message: err instanceof Error ? err.message : 'Free geocoding failed',
        });
      }
    }

    const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
    url.searchParams.set('key', apiKey);
    url.searchParams.set('region', 'in');
    url.searchParams.set('language', 'en');

    if (parsedLat !== null && parsedLng !== null) {
      url.searchParams.set('latlng', `${parsedLat},${parsedLng}`);
    } else {
      url.searchParams.set('address', addressRaw.slice(0, 240));
    }

    const upstream = await fetch(url.toString(), { headers: { Accept: 'application/json' } });
    const data = await upstream.json().catch(() => ({}));

    if (
      upstream.status === 429 ||
      data?.status === 'OVER_QUERY_LIMIT' ||
      data?.status === 'OVER_DAILY_LIMIT'
    ) {
      return reply.code(429).send({
        error: 'RESOURCE_EXHAUSTED',
        message: data?.error_message || 'Google Maps Geocoding quota exceeded.',
      });
    }

    if (!upstream.ok || (data?.status && data.status !== 'OK' && data.status !== 'ZERO_RESULTS')) {
      return reply.code(502).send({
        error: 'GEOCODE_UPSTREAM_ERROR',
        status: data?.status || upstream.status,
      });
    }

    const first = Array.isArray(data?.results) ? data.results[0] : null;
    if (!first) {
      return { found: false, formattedAddress: '', line1: '', line2: '', city: '', state: '', postalCode: '', lat: null, lng: null };
    }

    return {
      found: true,
      provider: 'google_maps',
      ...parseGoogleGeocodeResult(first),
    };
  });
}
