import { haulCurve, type LonLat } from '../geo'
import { destinationById, hubById, kmBetween, originById, type Place } from '../lanes'
import { dropPoint, loadPoint, type RouteId, type Simulation } from '../model'
import type { VehicleKind } from '../components/Vehicle'

export interface LaneStop {
  id: string
  name: string
  lon: number
  lat: number
}

export interface LanePath {
  points: LonLat[]
  lengths: number[]
  totalKm: number
  stops: LaneStop[]
  loadT: number
  hubT: number
}

function densify(points: LonLat[], stepKm = 80) {
  if (points.length < 2) return points
  const out: LonLat[] = [points[0]]
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1]
    const b = points[i]
    const km = kmBetween({ name: '', lon: a.lon, lat: a.lat }, { name: '', lon: b.lon, lat: b.lat })
    const steps = Math.max(1, Math.ceil(km / stepKm))
    for (let s = 1; s <= steps; s += 1) {
      const t = s / steps
      out.push({ lon: a.lon + (b.lon - a.lon) * t, lat: a.lat + (b.lat - a.lat) * t })
    }
  }
  return out
}

function placeOf(place: Place) {
  return { name: place.name, lon: place.lon, lat: place.lat }
}

/** B2 road from Windhoek to Walvis Bay, traced along the highway rather than town-to-town chords. */
export const B2_WINDHOEK_WALVIS: LonLat[] = [
  { lon: 17.08307, lat: -22.56060 },
  { lon: 17.08334, lat: -22.55472 },
  { lon: 17.08254, lat: -22.54839 },
  { lon: 17.08084, lat: -22.54270 },
  { lon: 17.07615, lat: -22.54051 },
  { lon: 17.06998, lat: -22.53586 },
  { lon: 17.07034, lat: -22.53110 },
  { lon: 17.07228, lat: -22.52484 },
  { lon: 17.07347, lat: -22.51691 },
  { lon: 17.07552, lat: -22.51034 },
  { lon: 17.07794, lat: -22.50424 },
  { lon: 17.07888, lat: -22.49595 },
  { lon: 17.07882, lat: -22.48680 },
  { lon: 17.07836, lat: -22.47862 },
  { lon: 17.07807, lat: -22.47175 },
  { lon: 17.07783, lat: -22.46428 },
  { lon: 17.07669, lat: -22.45741 },
  { lon: 17.07538, lat: -22.45078 },
  { lon: 17.07279, lat: -22.44404 },
  { lon: 17.07212, lat: -22.43756 },
  { lon: 17.07161, lat: -22.43119 },
  { lon: 17.07097, lat: -22.42411 },
  { lon: 17.06962, lat: -22.41751 },
  { lon: 17.06998, lat: -22.41109 },
  { lon: 17.07033, lat: -22.40468 },
  { lon: 17.06737, lat: -22.39718 },
  { lon: 17.06450, lat: -22.39134 },
  { lon: 17.06273, lat: -22.38445 },
  { lon: 17.06057, lat: -22.37738 },
  { lon: 17.05822, lat: -22.37137 },
  { lon: 17.05528, lat: -22.36391 },
  { lon: 17.05266, lat: -22.35720 },
  { lon: 17.05143, lat: -22.35078 },
  { lon: 17.05385, lat: -22.34346 },
  { lon: 17.05359, lat: -22.33604 },
  { lon: 17.05089, lat: -22.32852 },
  { lon: 17.04563, lat: -22.31035 },
  { lon: 17.04340, lat: -22.30272 },
  { lon: 17.03989, lat: -22.29049 },
  { lon: 17.03730, lat: -22.28152 },
  { lon: 17.03437, lat: -22.27340 },
  { lon: 17.02966, lat: -22.26254 },
  { lon: 17.02496, lat: -22.25172 },
  { lon: 17.02262, lat: -22.23942 },
  { lon: 17.02053, lat: -22.22427 },
  { lon: 17.01640, lat: -22.21508 },
  { lon: 17.01266, lat: -22.20873 },
  { lon: 17.00768, lat: -22.20020 },
  { lon: 17.00329, lat: -22.19306 },
  { lon: 17.00033, lat: -22.18530 },
  { lon: 16.99816, lat: -22.17842 },
  { lon: 16.99807, lat: -22.17158 },
  { lon: 16.99888, lat: -22.16357 },
  { lon: 16.99842, lat: -22.15715 },
  { lon: 16.99395, lat: -22.15092 },
  { lon: 16.98907, lat: -22.14482 },
  { lon: 16.98396, lat: -22.13846 },
  { lon: 16.97298, lat: -22.12482 },
  { lon: 16.96720, lat: -22.11762 },
  { lon: 16.95978, lat: -22.11091 },
  { lon: 16.95221, lat: -22.10503 },
  { lon: 16.94421, lat: -22.09871 },
  { lon: 16.93487, lat: -22.09139 },
  { lon: 16.93074, lat: -22.08591 },
  { lon: 16.92880, lat: -22.07859 },
  { lon: 16.92642, lat: -22.07155 },
  { lon: 16.92237, lat: -22.06474 },
  { lon: 16.91796, lat: -22.05739 },
  { lon: 16.91142, lat: -22.04951 },
  { lon: 16.90573, lat: -22.04300 },
  { lon: 16.90118, lat: -22.03835 },
  { lon: 16.90156, lat: -22.03131 },
  { lon: 16.90201, lat: -22.02293 },
  { lon: 16.90235, lat: -22.01620 },
  { lon: 16.90209, lat: -22.00964 },
  { lon: 16.90171, lat: -21.99981 },
  { lon: 16.90247, lat: -21.99355 },
  { lon: 16.90631, lat: -21.98839 },
  { lon: 16.91337, lat: -21.98545 },
  { lon: 16.91306, lat: -21.98229 },
  { lon: 16.91074, lat: -21.97865 },
  { lon: 16.90721, lat: -21.97451 },
  { lon: 16.90050, lat: -21.97201 },
  { lon: 16.89362, lat: -21.97092 },
  { lon: 16.88553, lat: -21.96957 },
  { lon: 16.87341, lat: -21.96757 },
  { lon: 16.85691, lat: -21.96486 },
  { lon: 16.83402, lat: -21.96109 },
  { lon: 16.80577, lat: -21.95649 },
  { lon: 16.79884, lat: -21.95557 },
  { lon: 16.78952, lat: -21.95435 },
  { lon: 16.77503, lat: -21.95255 },
  { lon: 16.76373, lat: -21.95106 },
  { lon: 16.73137, lat: -21.94707 },
  { lon: 16.71778, lat: -21.94536 },
  { lon: 16.71077, lat: -21.94431 },
  { lon: 16.70283, lat: -21.94099 },
  { lon: 16.69214, lat: -21.93606 },
  { lon: 16.68561, lat: -21.93370 },
  { lon: 16.67824, lat: -21.93264 },
  { lon: 16.67027, lat: -21.93148 },
  { lon: 16.66186, lat: -21.93026 },
  { lon: 16.65351, lat: -21.92802 },
  { lon: 16.64671, lat: -21.92506 },
  { lon: 16.64184, lat: -21.91987 },
  { lon: 16.63565, lat: -21.91728 },
  { lon: 16.62806, lat: -21.91651 },
  { lon: 16.62116, lat: -21.91580 },
  { lon: 16.60936, lat: -21.91459 },
  { lon: 16.59918, lat: -21.91355 },
  { lon: 16.58804, lat: -21.91238 },
  { lon: 16.57847, lat: -21.91140 },
  { lon: 16.57066, lat: -21.91059 },
  { lon: 16.56298, lat: -21.90981 },
  { lon: 16.54520, lat: -21.90797 },
  { lon: 16.53773, lat: -21.90722 },
  { lon: 16.53045, lat: -21.90645 },
  { lon: 16.52378, lat: -21.90390 },
  { lon: 16.51773, lat: -21.89970 },
  { lon: 16.50678, lat: -21.89787 },
  { lon: 16.47985, lat: -21.89600 },
  { lon: 16.45990, lat: -21.89458 },
  { lon: 16.45283, lat: -21.89409 },
  { lon: 16.44515, lat: -21.89443 },
  { lon: 16.43353, lat: -21.89622 },
  { lon: 16.42439, lat: -21.89762 },
  { lon: 16.41454, lat: -21.89914 },
  { lon: 16.40752, lat: -21.90024 },
  { lon: 16.38538, lat: -21.90363 },
  { lon: 16.37781, lat: -21.90479 },
  { lon: 16.36820, lat: -21.90626 },
  { lon: 16.35520, lat: -21.90826 },
  { lon: 16.33822, lat: -21.91086 },
  { lon: 16.33058, lat: -21.91222 },
  { lon: 16.32394, lat: -21.91347 },
  { lon: 16.31665, lat: -21.91466 },
  { lon: 16.30897, lat: -21.91569 },
  { lon: 16.30163, lat: -21.91575 },
  { lon: 16.29050, lat: -21.91573 },
  { lon: 16.28319, lat: -21.91571 },
  { lon: 16.27260, lat: -21.91569 },
  { lon: 16.26570, lat: -21.91566 },
  { lon: 16.25714, lat: -21.91564 },
  { lon: 16.24924, lat: -21.91562 },
  { lon: 16.24133, lat: -21.91559 },
  { lon: 16.21975, lat: -21.91549 },
  { lon: 16.20419, lat: -21.91550 },
  { lon: 16.17357, lat: -21.91538 },
  { lon: 16.15839, lat: -21.91533 },
  { lon: 16.12932, lat: -21.91526 },
  { lon: 16.12240, lat: -21.91613 },
  { lon: 16.11028, lat: -21.92041 },
  { lon: 16.09830, lat: -21.92460 },
  { lon: 16.08195, lat: -21.93031 },
  { lon: 16.07501, lat: -21.93272 },
  { lon: 16.05937, lat: -21.93819 },
  { lon: 16.05290, lat: -21.94072 },
  { lon: 16.04105, lat: -21.94752 },
  { lon: 16.02994, lat: -21.95195 },
  { lon: 16.02047, lat: -21.95544 },
  { lon: 16.01412, lat: -21.95885 },
  { lon: 15.99895, lat: -21.96860 },
  { lon: 15.99241, lat: -21.96960 },
  { lon: 15.98016, lat: -21.96487 },
  { lon: 15.96653, lat: -21.95948 },
  { lon: 15.96008, lat: -21.95689 },
  { lon: 15.94104, lat: -21.94936 },
  { lon: 15.92700, lat: -21.94373 },
  { lon: 15.91975, lat: -21.94086 },
  { lon: 15.88760, lat: -21.93777 },
  { lon: 15.87950, lat: -21.93714 },
  { lon: 15.87035, lat: -21.93638 },
  { lon: 15.86318, lat: -21.93581 },
  { lon: 15.85637, lat: -21.93477 },
  { lon: 15.85049, lat: -21.93828 },
  { lon: 15.84460, lat: -21.94165 },
  { lon: 15.83836, lat: -21.94076 },
  { lon: 15.83260, lat: -21.93939 },
  { lon: 15.82693, lat: -21.93844 },
  { lon: 15.82025, lat: -21.93645 },
  { lon: 15.81335, lat: -21.93440 },
  { lon: 15.80619, lat: -21.93299 },
  { lon: 15.79932, lat: -21.93189 },
  { lon: 15.79223, lat: -21.93073 },
  { lon: 15.78510, lat: -21.93016 },
  { lon: 15.77785, lat: -21.93068 },
  { lon: 15.76791, lat: -21.93139 },
  { lon: 15.76104, lat: -21.93190 },
  { lon: 15.75320, lat: -21.93245 },
  { lon: 15.74612, lat: -21.93296 },
  { lon: 15.73514, lat: -21.93374 },
  { lon: 15.72067, lat: -21.93479 },
  { lon: 15.71329, lat: -21.93533 },
  { lon: 15.70564, lat: -21.93587 },
  { lon: 15.69697, lat: -21.93649 },
  { lon: 15.68871, lat: -21.93580 },
  { lon: 15.68125, lat: -21.93504 },
  { lon: 15.67372, lat: -21.93532 },
  { lon: 15.66722, lat: -21.93736 },
  { lon: 15.65352, lat: -21.94776 },
  { lon: 15.64705, lat: -21.95274 },
  { lon: 15.64084, lat: -21.95713 },
  { lon: 15.63422, lat: -21.96175 },
  { lon: 15.62457, lat: -21.96851 },
  { lon: 15.61902, lat: -21.97240 },
  { lon: 15.61403, lat: -21.97706 },
  { lon: 15.61054, lat: -21.98282 },
  { lon: 15.60477, lat: -21.98812 },
  { lon: 15.59557, lat: -21.99399 },
  { lon: 15.58914, lat: -21.99682 },
  { lon: 15.58482, lat: -22.00099 },
  { lon: 15.57810, lat: -21.99959 },
  { lon: 15.56668, lat: -21.99898 },
  { lon: 15.55873, lat: -21.99858 },
  { lon: 15.55128, lat: -21.99605 },
  { lon: 15.54401, lat: -21.99456 },
  { lon: 15.53638, lat: -21.99286 },
  { lon: 15.50337, lat: -21.98566 },
  { lon: 15.49109, lat: -21.98297 },
  { lon: 15.48112, lat: -21.98079 },
  { lon: 15.47264, lat: -21.97893 },
  { lon: 15.46527, lat: -21.97761 },
  { lon: 15.45574, lat: -21.97873 },
  { lon: 15.44702, lat: -21.97984 },
  { lon: 15.43627, lat: -21.98121 },
  { lon: 15.42925, lat: -21.98211 },
  { lon: 15.42222, lat: -21.98294 },
  { lon: 15.41461, lat: -21.98381 },
  { lon: 15.40769, lat: -21.98458 },
  { lon: 15.39847, lat: -21.98394 },
  { lon: 15.39171, lat: -21.98317 },
  { lon: 15.38331, lat: -21.98222 },
  { lon: 15.37172, lat: -21.98091 },
  { lon: 15.36361, lat: -21.97998 },
  { lon: 15.35338, lat: -21.97880 },
  { lon: 15.34612, lat: -21.97908 },
  { lon: 15.33933, lat: -21.98168 },
  { lon: 15.33225, lat: -21.98442 },
  { lon: 15.32564, lat: -21.98696 },
  { lon: 15.31719, lat: -21.99026 },
  { lon: 15.31124, lat: -21.99507 },
  { lon: 15.30691, lat: -22.00082 },
  { lon: 15.30102, lat: -22.00859 },
  { lon: 15.29124, lat: -22.02151 },
  { lon: 15.28496, lat: -22.02983 },
  { lon: 15.27974, lat: -22.03677 },
  { lon: 15.27346, lat: -22.04509 },
  { lon: 15.26784, lat: -22.05253 },
  { lon: 15.26314, lat: -22.05875 },
  { lon: 15.25917, lat: -22.06394 },
  { lon: 15.24624, lat: -22.07357 },
  { lon: 15.23740, lat: -22.07984 },
  { lon: 15.23203, lat: -22.08387 },
  { lon: 15.22903, lat: -22.08990 },
  { lon: 15.22599, lat: -22.09764 },
  { lon: 15.22349, lat: -22.10407 },
  { lon: 15.22109, lat: -22.11022 },
  { lon: 15.21846, lat: -22.11633 },
  { lon: 15.21447, lat: -22.12154 },
  { lon: 15.21087, lat: -22.12759 },
  { lon: 15.21623, lat: -22.13141 },
  { lon: 15.21291, lat: -22.13095 },
  { lon: 15.20861, lat: -22.13135 },
  { lon: 15.20217, lat: -22.13913 },
  { lon: 15.19501, lat: -22.14758 },
  { lon: 15.18951, lat: -22.15407 },
  { lon: 15.18512, lat: -22.15926 },
  { lon: 15.18032, lat: -22.16490 },
  { lon: 15.17600, lat: -22.17090 },
  { lon: 15.17215, lat: -22.17668 },
  { lon: 15.16833, lat: -22.18241 },
  { lon: 15.16467, lat: -22.18787 },
  { lon: 15.16114, lat: -22.19342 },
  { lon: 15.16184, lat: -22.20145 },
  { lon: 15.16271, lat: -22.20772 },
  { lon: 15.16073, lat: -22.21413 },
  { lon: 15.15825, lat: -22.22165 },
  { lon: 15.15579, lat: -22.22766 },
  { lon: 15.15089, lat: -22.23355 },
  { lon: 15.14578, lat: -22.23969 },
  { lon: 15.14117, lat: -22.24524 },
  { lon: 15.13546, lat: -22.25203 },
  { lon: 15.13000, lat: -22.26285 },
  { lon: 15.12674, lat: -22.27011 },
  { lon: 15.12284, lat: -22.27886 },
  { lon: 15.11988, lat: -22.28481 },
  { lon: 15.11611, lat: -22.29109 },
  { lon: 15.11239, lat: -22.29730 },
  { lon: 15.10898, lat: -22.30290 },
  { lon: 15.10362, lat: -22.31007 },
  { lon: 15.09809, lat: -22.31742 },
  { lon: 15.09412, lat: -22.32270 },
  { lon: 15.08968, lat: -22.32859 },
  { lon: 15.08571, lat: -22.33387 },
  { lon: 15.08132, lat: -22.33971 },
  { lon: 15.07738, lat: -22.34584 },
  { lon: 15.07320, lat: -22.35271 },
  { lon: 15.06942, lat: -22.35899 },
  { lon: 15.06542, lat: -22.36555 },
  { lon: 15.06178, lat: -22.37152 },
  { lon: 15.05779, lat: -22.37755 },
  { lon: 15.05358, lat: -22.38267 },
  { lon: 15.04838, lat: -22.38897 },
  { lon: 15.04414, lat: -22.39408 },
  { lon: 15.03664, lat: -22.39807 },
  { lon: 15.02937, lat: -22.40113 },
  { lon: 15.02263, lat: -22.40399 },
  { lon: 15.01562, lat: -22.41131 },
  { lon: 15.01245, lat: -22.41728 },
  { lon: 15.00274, lat: -22.42607 },
  { lon: 14.99764, lat: -22.43035 },
  { lon: 14.99056, lat: -22.43626 },
  { lon: 14.98518, lat: -22.44075 },
  { lon: 14.97662, lat: -22.44796 },
  { lon: 14.96768, lat: -22.45547 },
  { lon: 14.95960, lat: -22.46228 },
  { lon: 14.95376, lat: -22.46719 },
  { lon: 14.94784, lat: -22.47148 },
  { lon: 14.93865, lat: -22.47594 },
  { lon: 14.92454, lat: -22.48280 },
  { lon: 14.91818, lat: -22.48769 },
  { lon: 14.91277, lat: -22.49325 },
  { lon: 14.90700, lat: -22.49916 },
  { lon: 14.90238, lat: -22.50395 },
  { lon: 14.89449, lat: -22.51198 },
  { lon: 14.88659, lat: -22.51812 },
  { lon: 14.88104, lat: -22.52229 },
  { lon: 14.87554, lat: -22.52739 },
  { lon: 14.86846, lat: -22.53276 },
  { lon: 14.85856, lat: -22.54013 },
  { lon: 14.85172, lat: -22.54562 },
  { lon: 14.84184, lat: -22.55179 },
  { lon: 14.83489, lat: -22.55596 },
  { lon: 14.82278, lat: -22.56323 },
  { lon: 14.81681, lat: -22.56683 },
  { lon: 14.81069, lat: -22.56999 },
  { lon: 14.79919, lat: -22.57374 },
  { lon: 14.79197, lat: -22.57607 },
  { lon: 14.78351, lat: -22.57681 },
  { lon: 14.77491, lat: -22.57731 },
  { lon: 14.76708, lat: -22.57776 },
  { lon: 14.75975, lat: -22.57930 },
  { lon: 14.72815, lat: -22.58733 },
  { lon: 14.72774, lat: -22.58180 },
  { lon: 14.72839, lat: -22.57549 },
  { lon: 14.73132, lat: -22.56966 },
  { lon: 14.73284, lat: -22.56411 },
  { lon: 14.73354, lat: -22.55774 },
  { lon: 14.73444, lat: -22.55136 },
  { lon: 14.73844, lat: -22.54601 },
  { lon: 14.74199, lat: -22.54061 },
  { lon: 14.74532, lat: -22.53483 },
  { lon: 14.74893, lat: -22.52908 },
  { lon: 14.75419, lat: -22.52511 },
  { lon: 14.75794, lat: -22.51960 },
  { lon: 14.75678, lat: -22.52110 },
  { lon: 14.75272, lat: -22.52646 },
  { lon: 14.74734, lat: -22.53040 },
  { lon: 14.74427, lat: -22.53660 },
  { lon: 14.74088, lat: -22.54238 },
  { lon: 14.73697, lat: -22.54807 },
  { lon: 14.73396, lat: -22.55414 },
  { lon: 14.73341, lat: -22.56047 },
  { lon: 14.73338, lat: -22.56701 },
  { lon: 14.72984, lat: -22.57217 },
  { lon: 14.72783, lat: -22.57930 },
  { lon: 14.72726, lat: -22.58645 },
  { lon: 14.72151, lat: -22.58905 },
  { lon: 14.71369, lat: -22.59326 },
  { lon: 14.68500, lat: -22.60924 },
  { lon: 14.65263, lat: -22.62732 },
  { lon: 14.64576, lat: -22.63114 },
  { lon: 14.63210, lat: -22.63877 },
  { lon: 14.62387, lat: -22.64335 },
  { lon: 14.61453, lat: -22.64810 },
  { lon: 14.60761, lat: -22.65129 },
  { lon: 14.60047, lat: -22.65458 },
  { lon: 14.59352, lat: -22.65781 },
  { lon: 14.58644, lat: -22.66110 },
  { lon: 14.57943, lat: -22.66430 },
  { lon: 14.57293, lat: -22.66728 },
  { lon: 14.56424, lat: -22.66908 },
  { lon: 14.55771, lat: -22.67039 },
  { lon: 14.55091, lat: -22.67176 },
  { lon: 14.54456, lat: -22.67545 },
  { lon: 14.53775, lat: -22.67695 },
  { lon: 14.53059, lat: -22.67791 },
  { lon: 14.52654, lat: -22.67838 },
  { lon: 14.52866, lat: -22.68443 },
  { lon: 14.53066, lat: -22.69083 },
  { lon: 14.52871, lat: -22.69628 },
  { lon: 14.52309, lat: -22.70012 },
  { lon: 14.52362, lat: -22.70723 },
  { lon: 14.52710, lat: -22.71278 },
  { lon: 14.52921, lat: -22.71919 },
  { lon: 14.53064, lat: -22.72610 },
  { lon: 14.53206, lat: -22.73350 },
  { lon: 14.53328, lat: -22.73986 },
  { lon: 14.53455, lat: -22.74656 },
  { lon: 14.53584, lat: -22.75314 },
  { lon: 14.53711, lat: -22.76016 },
  { lon: 14.53853, lat: -22.76829 },
  { lon: 14.54035, lat: -22.77794 },
  { lon: 14.54150, lat: -22.78422 },
  { lon: 14.54377, lat: -22.79641 },
  { lon: 14.54505, lat: -22.80326 },
  { lon: 14.54622, lat: -22.80974 },
  { lon: 14.54565, lat: -22.81746 },
  { lon: 14.54460, lat: -22.82532 },
  { lon: 14.54375, lat: -22.83181 },
  { lon: 14.54284, lat: -22.83866 },
  { lon: 14.54194, lat: -22.84553 },
  { lon: 14.54217, lat: -22.85286 },
  { lon: 14.54252, lat: -22.86005 },
  { lon: 14.54291, lat: -22.86813 },
  { lon: 14.54328, lat: -22.87522 },
  { lon: 14.54362, lat: -22.88176 },
  { lon: 14.54392, lat: -22.88861 },
  { lon: 14.54421, lat: -22.89541 },
  { lon: 14.54441, lat: -22.90193 },
  { lon: 14.54436, lat: -22.91973 },
  { lon: 14.54055, lat: -22.92496 },
  { lon: 14.53703, lat: -22.93039 },
  { lon: 14.53199, lat: -22.93509 },
  { lon: 14.52569, lat: -22.93593 },
  { lon: 14.51938, lat: -22.93391 },
  { lon: 14.51201, lat: -22.93802 },
  { lon: 14.50759, lat: -22.93888 },
  { lon: 14.50742, lat: -22.93873 },
]

function inlandLeg(plant: LonLat, load: LonLat) {
  const namibia =
    Math.abs(plant.lon - 17.08) < 0.2 &&
    Math.abs(plant.lat + 22.56) < 0.2 &&
    Math.abs(load.lon - 14.51) < 0.25 &&
    Math.abs(load.lat + 22.96) < 0.25
  if (!namibia) return densify([plant, load], 18)
  return densify([{ lon: plant.lon, lat: plant.lat }, ...B2_WINDHOEK_WALVIS.slice(1), { lon: load.lon, lat: load.lat }], 1)
}

export function buildLanePath(sim: Simulation, route: RouteId): LanePath {
  const inputs = sim.inputs
  const origin = originById(inputs.origin)
  const hub = hubById(inputs.hub)
  const load = loadPoint(inputs)
  const drop = dropPoint(inputs)
  const dest = destinationById(inputs.destination)
  const directLane = haulCurve(inputs.haul, load, drop)
  const hubMain = haulCurve(inputs.haul, load, inputs.haul === 'air' ? drop : hub.port)
  const onwardMode =
    inputs.haul === 'air' ? 'air' : inputs.haul === 'road' || inputs.lastMile === 'truck' ? 'road' : 'ocean'
  const onward = inputs.haul === 'ocean' || route === 'hub' ? haulCurve(onwardMode, hub.port, drop) : []
  const inland = inlandLeg(origin.plant, load)
  const raw: LonLat[] = route === 'hub' ? [...inland, ...hubMain, ...onward] : [...inland, ...directLane]
  const points = densify(raw, inputs.haul === 'air' ? 120 : 70)
  const lengths = [0]
  for (let i = 1; i < points.length; i += 1) {
    lengths.push(
      lengths[i - 1] +
        kmBetween(
          { name: '', lon: points[i - 1].lon, lat: points[i - 1].lat },
          { name: '', lon: points[i].lon, lat: points[i].lat },
        ),
    )
  }
  const totalKm = lengths[lengths.length - 1] || 1
  const nearest = (lon: number, lat: number) => {
    let best = 0
    let bestD = Infinity
    for (let i = 0; i < points.length; i += 1) {
      const d = Math.hypot(points[i].lon - lon, points[i].lat - lat)
      if (d < bestD) {
        bestD = d
        best = i
      }
    }
    return lengths[best] / totalKm
  }
  const stops: LaneStop[] = [
    { id: 'origin', ...placeOf(origin.plant) },
    { id: 'load', ...placeOf(load) },
    { id: 'hub', ...placeOf(hub.port) },
    { id: 'destination', name: drop.name, lon: drop.lon, lat: drop.lat },
    { id: 'city', name: dest.city, lon: dest.cityPlace.lon, lat: dest.cityPlace.lat },
  ]
  return {
    points,
    lengths,
    totalKm,
    stops,
    loadT: nearest(load.lon, load.lat),
    hubT: nearest(hub.port.lon, hub.port.lat),
  }
}

export function costProgress(storyT: number, path: LanePath, route: RouteId) {
  const t = Math.min(1, Math.max(0, storyT))
  const load = Math.max(0.02, path.loadT)
  const hub = Math.max(load + 0.04, path.hubT)
  const stages = 8
  const at = (index: number, local: number) => (index + Math.min(1, Math.max(0, local))) / stages
  if (t < load * 0.08) return at(0, t / Math.max(0.001, load * 0.08))
  if (t < load) return at(1, (t - load * 0.08) / Math.max(0.001, load * 0.92))
  if (t < load + 0.02) return at(2, (t - load) / 0.02)
  const freightEnd = route === 'hub' ? hub : 0.84
  if (t < freightEnd) return at(3, (t - load - 0.02) / Math.max(0.04, freightEnd - load - 0.02))
  if (route === 'hub' && t < hub + 0.025) return at(4, (t - hub) / 0.025)
  if (route !== 'hub' && t < 0.87) return at(4, (t - 0.84) / 0.03)
  const dutyStart = route === 'hub' ? hub + 0.025 : 0.87
  if (t < 0.91) return at(5, (t - dutyStart) / Math.max(0.02, 0.91 - dutyStart))
  if (t < 0.97) return at(6, (t - 0.91) / 0.06)
  return at(7, (t - 0.97) / 0.03)
}

export function storyProgress(scrollT: number, path: LanePath) {
  const t = Math.min(1, Math.max(0, scrollT))
  const load = Math.min(0.2, Math.max(0.035, path.loadT))
  if (t < 0.07) return 0
  if (t < 0.26) return load * ((t - 0.07) / 0.19)
  if (t < 0.84) return load + (0.9 - load) * ((t - 0.26) / 0.58)
  return 0.9 + 0.1 * ((t - 0.84) / 0.16)
}

export function sampleLane(path: LanePath, t: number) {
  const target = Math.min(1, Math.max(0, t)) * path.totalKm
  let lo = 1
  let hi = path.lengths.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (path.lengths[mid] < target) lo = mid + 1
    else hi = mid
  }
  const index = Math.max(1, lo)
  const span = path.lengths[index] - path.lengths[index - 1] || 1
  const f = Math.min(1, Math.max(0, (target - path.lengths[index - 1]) / span))
  const a = path.points[index - 1]
  const b = path.points[index]
  return {
    lon: a.lon + (b.lon - a.lon) * f,
    lat: a.lat + (b.lat - a.lat) * f,
  }
}

export function vehicleAt(t: number, sim: Simulation, route: RouteId, path: LanePath): VehicleKind {
  const haul = sim.inputs.haul
  if (haul === 'road') return t > 0.9 ? 'last' : 'truck'
  if (t < Math.max(0.03, path.loadT - 0.005)) return 'truck'
  if (haul === 'air') return t > 0.92 ? 'last' : 'air'
  const feederAt = route === 'hub' ? Math.max(path.hubT, 0.72) : 0.88
  if (t >= feederAt) return sim.inputs.lastMile === 'truck' ? 'last' : 'feeder'
  return 'ship'
}
