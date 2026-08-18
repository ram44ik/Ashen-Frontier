const ZONES = {
    "sector_01": {
        id: "sector_01",
        title: "zones.sector_01.title",
        width: 1600,
        height: 2200,
        blockedAreas: [
            { x: 200, y: 200, w: 400, h: 200 },
            { x: 1000, y: 700, w: 300, h: 500 },
            { x: 400, y: 1600, w: 800, h: 200 }
        ],
        paths: [
            { x: 300, y: 400, w: 200, h: 1200 },
            { x: 500, y: 1000, w: 500, h: 200 }
        ],
        objects: [
            { id: 'shelter', x: 800, y: 1000, w: 250, h: 180, type: 'shelter', name: 'Abandoned Shelter', nameKey: 'objects.shelter' },
            { id: 'exit', x: 1300, y: 100, w: 200, h: 150, type: 'exit', name: 'Zone Exit', nameKey: 'objects.zone_exit', targetZone: 'sector_02', targetX: 900, targetY: 2000 },
            { id: 'npc_mara', x: 700, y: 1100, r: 25, type: 'npc', name: 'Mara', nameKey: 'objects.mara', role: 'settlement technician' },
            { id: 'sector01_scrap_01', itemId: 'scrap_metal', quantity: 2, x: 300, y: 500, r: 30, type: 'pickup' },
            { id: 'sector01_scrap_02', itemId: 'scrap_metal', quantity: 3, x: 1200, y: 1400, r: 30, type: 'pickup' },
            { id: 'sector01_food_01', itemId: 'dry_food', quantity: 1, x: 600, y: 1900, r: 30, type: 'pickup' },
            { id: 'sector01_water_01', itemId: 'water_bottle', quantity: 1, x: 100, y: 100, r: 30, type: 'pickup' },
            { id: 'sector01_medkit_01', itemId: 'medical_kit', quantity: 1, x: 900, y: 300, r: 30, type: 'pickup' },
            { id: 'sector01_battery_01', itemId: 'old_battery', quantity: 1, x: 250, y: 1500, r: 30, type: 'pickup' }
        ]
    },
    "sector_02": {
        id: "sector_02",
        title: "zones.sector_02.title",
        width: 1800,
        height: 2400,
        blockedAreas: [
            { x: 300, y: 800, w: 400, h: 200 },
            { x: 1100, y: 1200, w: 300, h: 600 },
            { x: 600, y: 300, w: 600, h: 300 }
        ],
        paths: [
            { x: 700, y: 600, w: 400, h: 1800 }
        ],
        objects: [
            { id: 'relay_station', x: 700, y: 400, w: 400, h: 200, type: 'shelter', name: 'Relay Station', nameKey: 'objects.relay_station' },
            { id: 'return_exit', x: 900, y: 2200, w: 200, h: 150, type: 'exit', name: 'Return to Sector 01', nameKey: 'objects.return_exit', targetZone: 'sector_01', targetX: 1300, targetY: 300 },
            { id: 'sector02_scrap_01', itemId: 'scrap_metal', quantity: 2, x: 500, y: 1500, r: 30, type: 'pickup' },
            { id: 'sector02_water_01', itemId: 'water_bottle', quantity: 1, x: 1300, y: 900, r: 30, type: 'pickup' },
            { id: 'sector02_relay_terminal', x: 850, y: 350, w: 100, h: 50, type: 'interactive', name: 'Relay Terminal', nameKey: 'objects.relay_terminal' },
            { id: 'sector02_generator_01', x: 650, y: 450, w: 50, h: 100, type: 'interactive', name: 'Backup Generator', nameKey: 'objects.backup_generator' },
            { id: 'sector02_battery_01', itemId: 'old_battery', quantity: 1, x: 400, y: 1800, r: 25, type: 'pickup' },
            { id: 'sector02_antenna_01', x: 1050, y: 450, r: 40, type: 'interactive', name: 'Dish Antenna', nameKey: 'objects.dish_antenna' }
        ]
    }
};