import { WORLD_CONFIG } from '../core/GameConfig';
import type { MapDistrictData } from '../types';

/**
 * Sector 1: "Городские улицы" (2400 x 1800)
 * A handcrafted post-apocalyptic crossroads with wide avenues, sidewalks,
 * storefronts with angled facades, a central plaza with burning barrels,
 * abandoned vehicles, barricades, alleyways, and atmospheric storytelling debris.
 */
export const DISTRICT_ONE_MAP: MapDistrictData = {
  id: WORLD_CONFIG.DISTRICT_ID,
  name: WORLD_CONFIG.DISTRICT_NAME,
  sectorLabel: WORLD_CONFIG.SECTOR_LABEL,
  worldWidth: WORLD_CONFIG.WIDTH,
  worldHeight: WORLD_CONFIG.HEIGHT,
  spawn: { x: 1200, y: 900 },

  roads: [
    // Main horizontal avenue
    { x: 0, y: 760, w: 2400, h: 280, orientation: 'h' },
    // Main vertical avenue
    { x: 1050, y: 0, w: 300, h: 1800, orientation: 'v' },
    // Secondary west street
    { x: 260, y: 0, w: 190, h: 1800, orientation: 'v' },
    // Secondary east street
    { x: 1960, y: 0, w: 190, h: 1800, orientation: 'v' },
    // North service lane
    { x: 0, y: 200, w: 2400, h: 140, orientation: 'h' },
    // South service lane
    { x: 0, y: 1460, w: 2400, h: 140, orientation: 'h' },
  ],

  sidewalks: [
    // Central NW block apron
    { x: 450, y: 340, w: 600, h: 420 },
    // Central NE block apron
    { x: 1350, y: 340, w: 610, h: 420 },
    // Central SW block apron
    { x: 450, y: 1040, w: 600, h: 420 },
    // Central SE block apron
    { x: 1350, y: 1040, w: 610, h: 420 },
    // Far west aprons
    { x: 0, y: 340, w: 260, h: 420 },
    { x: 0, y: 1040, w: 260, h: 420 },
    // Far east aprons
    { x: 2150, y: 340, w: 250, h: 420 },
    { x: 2150, y: 1040, w: 250, h: 420 },
    // North strip sidewalks
    { x: 450, y: 0, w: 600, h: 200 },
    { x: 1350, y: 0, w: 610, h: 200 },
    // South strip sidewalks
    { x: 450, y: 1600, w: 600, h: 200 },
    { x: 1350, y: 1600, w: 610, h: 200 },
  ],

  buildings: [
    // NW block: Pharmacy & Hardware store with narrow walkable alley between
    {
      id: 'b_nw_1',
      x: 500,
      y: 390,
      w: 240,
      h: 250,
      facadeHeight: 34,
      roofStyle: 'concrete',
      wallColor: 0x5c5349,
      roofColor: 0x45484a,
      accentColor: 0x7c4835,
      awning: true,
      awningColor: 0x6b2f2a,
      label: 'АПТЕКА',
    },
    {
      id: 'b_nw_2',
      x: 790,
      y: 390,
      w: 210,
      h: 270,
      facadeHeight: 32,
      roofStyle: 'tar',
      wallColor: 0x4b4e52,
      roofColor: 0x2c2d30,
      accentColor: 0x5c6952,
      awning: true,
      awningColor: 0x354d3e,
      label: 'ХОЗТОВАРЫ',
    },

    // NE block: Diner & Auto shop
    {
      id: 'b_ne_1',
      x: 1400,
      y: 390,
      w: 230,
      h: 220,
      facadeHeight: 36,
      roofStyle: 'brick',
      wallColor: 0x694c42,
      roofColor: 0x4b3b36,
      accentColor: 0x9c7238,
      awning: true,
      awningColor: 0x7c4d24,
      label: 'КАФЕ',
    },
    {
      id: 'b_ne_2',
      x: 1680,
      y: 410,
      w: 230,
      h: 260,
      facadeHeight: 30,
      roofStyle: 'metal',
      wallColor: 0x434b52,
      roofColor: 0x3d454b,
      accentColor: 0x66737d,
      label: 'АВТОСЕРВИС',
    },

    // SW block: Market & corner kiosk (leaving plaza walkway open)
    {
      id: 'b_sw_1',
      x: 500,
      y: 1120,
      w: 280,
      h: 260,
      facadeHeight: 38,
      roofStyle: 'concrete',
      wallColor: 0x56544e,
      roofColor: 0x45484a,
      accentColor: 0x455a66,
      awning: true,
      awningColor: 0x2f4352,
      label: 'МАРКЕТ',
    },
    {
      id: 'b_sw_2',
      x: 840,
      y: 1190,
      w: 150,
      h: 190,
      facadeHeight: 28,
      roofStyle: 'brick',
      wallColor: 0x5c473e,
      roofColor: 0x4b3b36,
      accentColor: 0x806a52,
    },

    // SE block: Apartment complex & warehouse
    {
      id: 'b_se_1',
      x: 1410,
      y: 1120,
      w: 250,
      h: 260,
      facadeHeight: 36,
      roofStyle: 'tar',
      wallColor: 0x4f4e4a,
      roofColor: 0x2c2d30,
      accentColor: 0x73634e,
      label: 'ЖИЛОЙ ДОМ',
    },
    {
      id: 'b_se_2',
      x: 1710,
      y: 1130,
      w: 200,
      h: 240,
      facadeHeight: 32,
      roofStyle: 'metal',
      wallColor: 0x454d52,
      roofColor: 0x3d454b,
      accentColor: 0x5f686e,
      label: 'СКЛАД',
    },

    // Edge perimeter buildings framing the playable district
    {
      id: 'b_edge_w1',
      x: 20,
      y: 380,
      w: 185,
      h: 290,
      facadeHeight: 34,
      roofStyle: 'brick',
      wallColor: 0x5b443a,
      roofColor: 0x4b3b36,
      accentColor: 0x6e5548,
    },
    {
      id: 'b_edge_w2',
      x: 20,
      y: 1100,
      w: 185,
      h: 280,
      facadeHeight: 32,
      roofStyle: 'concrete',
      wallColor: 0x4e5152,
      roofColor: 0x45484a,
      accentColor: 0x636668,
    },
    {
      id: 'b_edge_e1',
      x: 2195,
      y: 380,
      w: 185,
      h: 300,
      facadeHeight: 34,
      roofStyle: 'tar',
      wallColor: 0x494c50,
      roofColor: 0x2c2d30,
      accentColor: 0x5c6064,
    },
    {
      id: 'b_edge_e2',
      x: 2195,
      y: 1100,
      w: 185,
      h: 280,
      facadeHeight: 34,
      roofStyle: 'brick',
      wallColor: 0x5c483d,
      roofColor: 0x4b3b36,
      accentColor: 0x735c4d,
    },

    // North perimeter facades
    {
      id: 'b_edge_n1',
      x: 500,
      y: 10,
      w: 230,
      h: 120,
      facadeHeight: 30,
      roofStyle: 'concrete',
      wallColor: 0x54524c,
      roofColor: 0x45484a,
      accentColor: 0x6c685f,
    },
    {
      id: 'b_edge_n2',
      x: 780,
      y: 10,
      w: 210,
      h: 120,
      facadeHeight: 30,
      roofStyle: 'metal',
      wallColor: 0x454b50,
      roofColor: 0x3d454b,
      accentColor: 0x5e676e,
    },
    {
      id: 'b_edge_n3',
      x: 1410,
      y: 10,
      w: 250,
      h: 120,
      facadeHeight: 30,
      roofStyle: 'brick',
      wallColor: 0x5e4940,
      roofColor: 0x4b3b36,
      accentColor: 0x745c50,
    },
    {
      id: 'b_edge_n4',
      x: 1710,
      y: 10,
      w: 200,
      h: 120,
      facadeHeight: 30,
      roofStyle: 'tar',
      wallColor: 0x46484b,
      roofColor: 0x2c2d30,
      accentColor: 0x5d5f63,
    },

    // South perimeter facades
    {
      id: 'b_edge_s1',
      x: 500,
      y: 1650,
      w: 260,
      h: 130,
      facadeHeight: 24,
      roofStyle: 'tar',
      wallColor: 0x4b4c4e,
      roofColor: 0x2c2d30,
      accentColor: 0x626365,
    },
    {
      id: 'b_edge_s2',
      x: 820,
      y: 1650,
      w: 180,
      h: 130,
      facadeHeight: 24,
      roofStyle: 'concrete',
      wallColor: 0x555652,
      roofColor: 0x45484a,
      accentColor: 0x6b6d68,
    },
    {
      id: 'b_edge_s3',
      x: 1400,
      y: 1650,
      w: 240,
      h: 130,
      facadeHeight: 24,
      roofStyle: 'brick',
      wallColor: 0x5c473e,
      roofColor: 0x4b3b36,
      accentColor: 0x755a4e,
    },
    {
      id: 'b_edge_s4',
      x: 1700,
      y: 1650,
      w: 220,
      h: 130,
      facadeHeight: 24,
      roofStyle: 'metal',
      wallColor: 0x43494e,
      roofColor: 0x3d454b,
      accentColor: 0x5e676e,
    },
  ],

  vehicles: [
    // Near central crossroads framing the opening shot nicely
    { id: 'v_1', kind: 'police', x: 960, y: 830, rotation: 0.22, bodyColor: 'veh_police' },
    { id: 'v_2', kind: 'taxi', x: 1455, y: 970, rotation: -0.35, bodyColor: 'veh_taxi' },
    { id: 'v_3', kind: 'ambulance', x: 1135, y: 550, rotation: 1.48, bodyColor: 'veh_ambulance' },
    { id: 'v_4', kind: 'sedan', x: 640, y: 965, rotation: 0.08, bodyColor: 'veh_sedan_rust' },
    { id: 'v_5', kind: 'van', x: 1270, y: 1250, rotation: -1.65, bodyColor: 'veh_van' },
    { id: 'v_6', kind: 'sedan', x: 1760, y: 825, rotation: 2.88, bodyColor: 'veh_sedan_olive' },
    { id: 'v_7', kind: 'sedan', x: 355, y: 530, rotation: 1.72, bodyColor: 'veh_sedan_slate' },
    { id: 'v_8', kind: 'sedan', x: 2055, y: 1280, rotation: 1.42, bodyColor: 'veh_sedan_rust' },
    { id: 'v_9', kind: 'police', x: 760, y: 268, rotation: -0.14, bodyColor: 'veh_police' },
    { id: 'v_10', kind: 'van', x: 1620, y: 1525, rotation: 0.16, bodyColor: 'veh_van' },
  ],

  props: [
    // Warm burning barrels casting atmospheric light around the crossroads & alleys
    { id: 'p_fire_1', kind: 'barrel_fire', x: 1030, y: 745, collidable: true },
    { id: 'p_fire_2', kind: 'barrel_fire', x: 1385, y: 745, collidable: true },
    { id: 'p_fire_3', kind: 'barrel_fire', x: 1030, y: 1070, collidable: true },
    { id: 'p_fire_4', kind: 'barrel_fire', x: 1385, y: 1070, collidable: true },
    { id: 'p_fire_5', kind: 'barrel_fire', x: 762, y: 515, collidable: true },
    { id: 'p_fire_6', kind: 'barrel_fire', x: 1650, y: 1265, collidable: true },

    // Streetlamps lighting main avenues
    { id: 'p_lamp_1', kind: 'lamp', x: 1020, y: 720, collidable: true },
    { id: 'p_lamp_2', kind: 'lamp', x: 1390, y: 720, collidable: true },
    { id: 'p_lamp_3', kind: 'lamp', x: 1020, y: 1090, collidable: true },
    { id: 'p_lamp_4', kind: 'lamp', x: 1390, y: 1090, collidable: true },
    { id: 'p_lamp_5', kind: 'lamp', x: 640, y: 720, collidable: true },
    { id: 'p_lamp_6', kind: 'lamp', x: 1740, y: 720, collidable: true },
    { id: 'p_lamp_7', kind: 'lamp', x: 640, y: 1085, collidable: true },
    { id: 'p_lamp_8', kind: 'lamp', x: 1740, y: 1085, collidable: true },
    { id: 'p_lamp_9', kind: 'lamp', x: 1020, y: 380, collidable: true },
    { id: 'p_lamp_10', kind: 'lamp', x: 1390, y: 1410, collidable: true },

    // Concrete barricades / roadblocks
    { id: 'p_bar_1', kind: 'barrier', x: 1125, y: 750, rotation: 0.08, collidable: true },
    { id: 'p_bar_2', kind: 'barrier', x: 1260, y: 750, rotation: -0.05, collidable: true },
    { id: 'p_bar_3', kind: 'barrier', x: 1035, y: 950, rotation: 1.52, collidable: true },
    { id: 'p_bar_4', kind: 'barrier', x: 840, y: 840, rotation: 0.35, collidable: true },
    { id: 'p_bar_5', kind: 'barrier', x: 1580, y: 920, rotation: -0.25, collidable: true },
    { id: 'p_bar_6', kind: 'barrier', x: 1200, y: 1425, rotation: 0, collidable: true },

    // Sandbag positions
    { id: 'p_sb_1', kind: 'sandbags', x: 1140, y: 1065, rotation: 0.05, collidable: true },
    { id: 'p_sb_2', kind: 'sandbags', x: 1360, y: 870, rotation: 1.48, collidable: true },
    { id: 'p_sb_3', kind: 'sandbags', x: 520, y: 790, rotation: 0.15, collidable: true },

    // Dumpsters tucked near alleys & storefronts
    { id: 'p_d_1', kind: 'dumpster', x: 765, y: 635, rotation: 1.57, collidable: true },
    { id: 'p_d_2', kind: 'dumpster', x: 1650, y: 455, rotation: 1.57, collidable: true },
    { id: 'p_d_3', kind: 'dumpster', x: 960, y: 1130, rotation: 0, collidable: true },
    { id: 'p_d_4', kind: 'dumpster', x: 1455, y: 1085, rotation: 0, collidable: true },
    { id: 'p_d_5', kind: 'dumpster', x: 520, y: 1080, rotation: 0, collidable: true },
    { id: 'p_d_6', kind: 'dumpster', x: 1875, y: 710, rotation: 0, collidable: true },

    // Supply crates (decorative foundations for Stage 6 loot containers)
    { id: 'p_cr_1', kind: 'crate', x: 1000, y: 675, collidable: true },
    { id: 'p_cr_2', kind: 'crate', x: 960, y: 695, rotation: 0.2, collidable: true },
    { id: 'p_cr_3', kind: 'crate', x: 1410, y: 650, collidable: true },
    { id: 'p_cr_4', kind: 'crate', x: 880, y: 1140, rotation: -0.15, collidable: true },
    { id: 'p_cr_5', kind: 'crate', x: 1680, y: 1185, collidable: true },
    { id: 'p_cr_6', kind: 'crate', x: 1170, y: 470, rotation: 0.35, collidable: true },

    // Rusted barrels
    { id: 'p_br_1', kind: 'barrel_rust', x: 1015, y: 490, collidable: true },
    { id: 'p_br_2', kind: 'barrel_rust', x: 1390, y: 500, collidable: true },
    { id: 'p_br_3', kind: 'barrel_rust', x: 810, y: 1145, collidable: true },
    { id: 'p_br_4', kind: 'barrel_rust', x: 1900, y: 1090, collidable: true },

    // Traffic cones
    { id: 'p_c_1', kind: 'cone', x: 1068, y: 775, collidable: false },
    { id: 'p_c_2', kind: 'cone', x: 1318, y: 775, collidable: false },
    { id: 'p_c_3', kind: 'cone', x: 1062, y: 1020, collidable: false },
    { id: 'p_c_4', kind: 'cone', x: 905, y: 815, collidable: false },
    { id: 'p_c_5', kind: 'cone', x: 1525, y: 945, collidable: false },
    { id: 'p_c_6', kind: 'cone', x: 1190, y: 500, collidable: false },

    // Trash bags
    { id: 'p_t_1', kind: 'trash', x: 540, y: 690, collidable: false },
    { id: 'p_t_2', kind: 'trash', x: 1470, y: 690, collidable: false },
    { id: 'p_t_3', kind: 'trash', x: 1010, y: 1120, collidable: false },
    { id: 'p_t_4', kind: 'trash', x: 1750, y: 1085, collidable: false },
    { id: 'p_t_5', kind: 'trash', x: 740, y: 1410, collidable: false },

    // Overgrown bushes & street trees framing corners
    { id: 'p_tree_1', kind: 'tree', x: 475, y: 725, scale: 1.05, collidable: false },
    { id: 'p_tree_2', kind: 'tree', x: 1935, y: 725, scale: 0.95, collidable: false },
    { id: 'p_tree_3', kind: 'tree', x: 475, y: 1070, scale: 1.1, collidable: false },
    { id: 'p_tree_4', kind: 'tree', x: 1935, y: 1415, scale: 1.0, collidable: false },
    { id: 'p_tree_5', kind: 'tree', x: 225, y: 715, scale: 0.9, collidable: false },
    { id: 'p_tree_6', kind: 'tree', x: 2170, y: 1055, scale: 1.0, collidable: false },
    { id: 'p_bush_1', kind: 'bush', x: 1020, y: 640, collidable: false },
    { id: 'p_bush_2', kind: 'bush', x: 1385, y: 1105, collidable: false },
    { id: 'p_bush_3', kind: 'bush', x: 810, y: 715, collidable: false },
    { id: 'p_bush_4', kind: 'bush', x: 1620, y: 715, collidable: false },
    { id: 'p_bush_5', kind: 'bush', x: 1015, y: 1390, collidable: false },
    { id: 'p_bush_6', kind: 'bush', x: 1390, y: 380, collidable: false },

    // Chain-link fences closing small gaps nicely
    { id: 'p_fh_1', kind: 'fence_h', x: 540, y: 1445, collidable: true },
    { id: 'p_fh_2', kind: 'fence_h', x: 1850, y: 355, collidable: true },
    { id: 'p_fv_1', kind: 'fence_v', x: 2175, y: 800, collidable: true },
    { id: 'p_fv_2', kind: 'fence_v', x: 225, y: 980, collidable: true },
  ],

  decals: [
    // Manhole covers along avenues
    { x: 1130, y: 865, kind: 'manhole' },
    { x: 1275, y: 940, kind: 'manhole' },
    { x: 740, y: 900, kind: 'manhole' },
    { x: 1650, y: 880, kind: 'manhole' },
    { x: 1200, y: 420, kind: 'manhole' },
    { x: 1200, y: 1330, kind: 'manhole' },

    // Tire skid marks near abandoned cars
    { x: 920, y: 825, kind: 'skid', rotation: 0.2 },
    { x: 1410, y: 960, kind: 'skid', rotation: -0.35 },
    { x: 600, y: 960, kind: 'skid', rotation: 0.08 },
    { x: 1140, y: 610, kind: 'skid', rotation: 1.52 },

    // Oil stains
    { x: 970, y: 840, kind: 'stain', scale: 1.15 },
    { x: 1455, y: 980, kind: 'stain', scale: 1.0 },
    { x: 1135, y: 560, kind: 'stain', scale: 1.3 },
    { x: 1270, y: 1260, kind: 'stain', scale: 1.2 },
    { x: 1190, y: 880, kind: 'stain', scale: 0.85, alpha: 0.45 },

    // Asphalt cracks
    { x: 1210, y: 915, kind: 'crack', rotation: 0.4, scale: 1.1 },
    { x: 1090, y: 830, kind: 'crack', rotation: 1.9, scale: 0.9 },
    { x: 1310, y: 980, kind: 'crack', rotation: 2.5, scale: 1.0 },
    { x: 880, y: 910, kind: 'crack', rotation: 0.8, scale: 1.2 },
    { x: 1580, y: 840, kind: 'crack', rotation: 1.2, scale: 1.1 },
    { x: 1230, y: 640, kind: 'crack', rotation: 0.2, scale: 0.95 },
    { x: 1160, y: 1180, kind: 'crack', rotation: 2.1, scale: 1.05 },

    // Newspapers & debris
    { x: 1080, y: 785, kind: 'paper', rotation: 0.3 },
    { x: 1320, y: 1020, kind: 'paper', rotation: -0.7 },
    { x: 990, y: 960, kind: 'paper', rotation: 1.2 },
    { x: 1460, y: 825, kind: 'paper', rotation: 2.4 },
    { x: 690, y: 800, kind: 'paper', rotation: 0.9 },
    { x: 1250, y: 1090, kind: 'paper', rotation: -1.1 },
    { x: 760, y: 560, kind: 'paper', rotation: 0.5 },

    // Weeds growing through concrete cracks
    { x: 1045, y: 740, kind: 'weeds', scale: 0.95 },
    { x: 1365, y: 740, kind: 'weeds', scale: 1.1 },
    { x: 1045, y: 1055, kind: 'weeds', scale: 1.0 },
    { x: 1360, y: 1055, kind: 'weeds', scale: 0.85 },
    { x: 510, y: 750, kind: 'weeds', scale: 1.15 },
    { x: 1890, y: 1045, kind: 'weeds', scale: 1.2 },
    { x: 1140, y: 1410, kind: 'weeds', scale: 1.1 },
    { x: 1290, y: 370, kind: 'weeds', scale: 0.95 },
  ],
};
