import type { ZoneId } from '../world/collision';

export type StoryAct = 0 | 1 | 2 | 3 | 4;
export type EndingType = 'none' | 'dark_pact' | 'snipped_thread' | 'broken_promise';

export interface InventoryItem {
  id: string;
  name: string;
  description: string;
  category: 'quest' | 'relic' | 'tool';
}

export interface RpgBoon {
  id: string;
  name: string;
  description: string;
}

export interface JournalNote {
  id: string;
  title: string;
  body: string;
}

export interface InteractablePoint {
  id: string;
  zone: ZoneId;
  x: number;
  z: number;
  radius: number;
  label: string;
  sublabel?: string;
}

export interface ObjectiveTarget {
  zone: ZoneId;
  x: number;
  z: number;
  title: string;
  detail: string;
}

export interface StorySnapshot {
  act: StoryAct;
  mayaPulse: number; // 0..100
  corruption: number;
  resolve: number;
  relicsFound: number;
  townPowerCut: boolean;
  floodlightRerouted: boolean;
  catacombFloodlightOn: boolean;
  braziersSnuffed: string[];
  act1Choice: 'none' | 'obey' | 'defy';
  act2Choice: 'none' | 'obey' | 'defy';
  act3Choice: 'none' | 'obey' | 'defy';
  ending: EndingType;
}

/**
 * Pure RPG Narrative, Inventory, Alignment, and Objective State Machine.
 */
export class StoryState {
  act: StoryAct = 0;
  mayaPulse = 84;
  corruption = 0;
  resolve = 0;

  hasLedger = false;
  hasMusicBox = false;
  hasIronShears = false;
  hasSilverLocket = false;
  hasFakeLocket = false;

  braziersSnuffed = new Set<string>();
  act1Choice: 'none' | 'obey' | 'defy' = 'none';
  act2Choice: 'none' | 'obey' | 'defy' = 'none';
  act3Choice: 'none' | 'obey' | 'defy' = 'none';

  townPowerCut = false;
  floodlightRerouted = false;
  catacombFloodlightOn = false;
  ending: EndingType = 'none';

  readonly inventory: InventoryItem[] = [
    {
      id: 'flashlight',
      name: 'Tactical Flashlight',
      description: 'Press [F] to toggle. Hold [RMB] to focus beam and briefly blind Pinky.',
      category: 'tool',
    },
    {
      id: 'red_ribbon',
      name: 'Knotted Crimson Ribbon',
      description: 'Tied tightly around your right pinky. Pulses in rhythm with Maya’s hospital monitor.',
      category: 'quest',
    },
  ];

  readonly boons: RpgBoon[] = [];
  readonly notes: JournalNote[] = [
    {
      id: 'note_pact',
      title: 'The Midnight Deal',
      body: 'Maya’s monitor was flatlining at Hollowbrook Clinic. In Barnaby’s shuttered toy shop, a pastel plush creature offered its impossibly long pinky. "Hook it, best friend. Her heart beats as long as you keep your promise."',
    },
  ];

  get relicsFound(): number {
    return (this.hasLedger ? 1 : 0) + (this.hasMusicBox ? 1 : 0) + (this.hasIronShears ? 1 : 0);
  }

  get stealthBonus(): number {
    let bonus = 0;
    if (this.boons.some((b) => b.id === 'velvet_tread')) bonus += 0.18;
    if (this.resolve >= 2) bonus += 0.1;
    return bonus;
  }

  get staminaRegenMultiplier(): number {
    return this.boons.some((b) => b.id === 'borrowed_breath') ? 1.45 : 1.0;
  }

  get aggressionLevel(): number {
    let agg = this.act * 0.55 + this.resolve * 0.45;
    if (this.townPowerCut) agg += 0.35;
    return Math.min(3, agg);
  }

  addItem(item: InventoryItem): void {
    if (!this.inventory.some((i) => i.id === item.id)) {
      this.inventory.push(item);
    }
  }

  removeItem(id: string): void {
    const idx = this.inventory.findIndex((i) => i.id === id);
    if (idx !== -1) this.inventory.splice(idx, 1);
  }

  addBoon(boon: RpgBoon): void {
    if (!this.boons.some((b) => b.id === boon.id)) {
      this.boons.push(boon);
    }
  }

  addNote(note: JournalNote): void {
    if (!this.notes.some((n) => n.id === note.id)) {
      this.notes.push(note);
    }
  }

  collectLedger(): void {
    if (this.hasLedger) return;
    this.hasLedger = true;
    this.hasFakeLocket = true;
    this.addItem({
      id: 'barnabys_ledger',
      name: "Barnaby's Severance Ledger",
      description: 'Severance Relic (1/3). Notes how Barnaby tried to cut Pinky’s red thread with cold iron under bright halogen light.',
      category: 'relic',
    });
    this.addItem({
      id: 'fake_locket',
      name: 'Tarnished Toy Locket',
      description: 'A convincing tin replica from Barnaby’s counter. Could fool Pinky in place of Mrs. Holloway’s heirloom.',
      category: 'quest',
    });
    this.addNote({
      id: 'note_ledger',
      title: "Barnaby's Final Entry (1987)",
      body: 'Three things break a Promise Pal’s contract: this Ledger’s true name, the Broken Music Box hidden at St. Jude’s, and my Iron Shears confiscated at the Police Kiosk. Flood the cellar with white light and snip the ribbon!',
    });
  }

  collectMusicBox(): void {
    if (this.hasMusicBox) return;
    this.hasMusicBox = true;
    this.addItem({
      id: 'music_box',
      name: 'Broken Promise Music Box',
      description: 'Severance Relic (2/3). Its jagged brass cylinder chimes backwards, disrupting Pinky’s lullaby.',
      category: 'relic',
    });
    this.addNote({
      id: 'note_musicbox',
      title: 'Chapel Choir Margin Note',
      body: 'When the toy shop mascot whispers through the cellar grate, focus bright light into its eyes. It hates the glare almost as much as broken promises.',
    });
  }

  collectIronShears(): void {
    if (this.hasIronShears) return;
    this.hasIronShears = true;
    this.addItem({
      id: 'iron_shears',
      name: "Barnaby's Cold-Iron Shears",
      description: 'Severance Relic (3/3). Heavy tailor shears forged to cut cursed crimson ribbon at the Pact Altar.',
      category: 'relic',
    });
  }

  completeAct1Holloway(obey: boolean): void {
    if (this.act1Choice !== 'none') return;
    if (obey) {
      this.act1Choice = 'obey';
      this.corruption += 1;
      this.mayaPulse = Math.min(100, this.mayaPulse + 14);
      this.hasSilverLocket = true;
      this.addItem({
        id: 'silver_locket',
        name: "Mrs. Holloway's Silver Locket",
        description: 'Warm from her hands. Inside is a faded wedding portrait. Pinky wants it on his altar.',
        category: 'quest',
      });
      this.addBoon({
        id: 'velvet_tread',
        name: 'Pact Boon: Velvet Tread',
        description: 'Your footsteps hush like plush velvet. Pinky detects you 18% less easily.',
      });
    } else {
      this.act1Choice = 'defy';
      this.resolve += 1;
      this.hasSilverLocket = true; // Carrying decoy to trick Pinky
      this.addNote({
        id: 'note_holloway_spared',
        title: 'A Quiet Mercy',
        body: 'You left Mrs. Holloway’s real heirloom untouched and pocketed a decoy. The red thread tightened painfully around your pinky—Pinky suspects you.',
      });
    }
  }

  snuffBrazier(id: string, defyOnFinal: boolean): { allDone: boolean } {
    this.braziersSnuffed.add(id);
    if (this.braziersSnuffed.size >= 3 && this.act2Choice === 'none') {
      if (defyOnFinal) {
        this.act2Choice = 'defy';
        this.resolve += 1;
        this.addNote({
          id: 'note_ward_ember',
          title: 'The Hidden Ember',
          body: 'You left a sliver of the Chapel’s ward burning beneath the ash. Pinky howled from the shadows of the graveyard.',
        });
      } else {
        this.act2Choice = 'obey';
        this.corruption += 1;
        this.mayaPulse = Math.min(100, this.mayaPulse + 12);
        this.addBoon({
          id: 'borrowed_breath',
          name: 'Pact Boon: Borrowed Breath',
          description: 'Dark adrenaline fuels your sprint. Stamina regenerates 45% faster.',
        });
      }
      return { allDone: true };
    }
    return { allDone: this.braziersSnuffed.size >= 3 };
  }

  completeAct3Power(obeyCutPower: boolean): void {
    if (this.act3Choice !== 'none') return;
    if (obeyCutPower) {
      this.act3Choice = 'obey';
      this.townPowerCut = true;
      this.corruption += 1;
      this.mayaPulse = Math.min(100, this.mayaPulse + 10);
      this.act = 4;
    } else {
      this.act3Choice = 'defy';
      this.floodlightRerouted = true;
      this.resolve += 1;
      this.act = 4;
      this.addNote({
        id: 'note_reroute',
        title: 'High-Voltage Reroute',
        body: 'You redirected Hollowbrook’s main circuit straight down into the Promise Pal Catacombs. Flip the Catacomb Floodlight switch to blind Pinky and sever the ribbon!',
      });
    }
  }

  canSeverPact(): boolean {
    return this.hasIronShears || this.relicsFound >= 2 || this.floodlightRerouted;
  }

  getActiveObjective(currentZone: ZoneId = 'town'): ObjectiveTarget {
    if (this.act === 0) {
      if (currentZone === 'catacombs') {
        return {
          zone: 'catacombs',
          x: 0,
          z: -15.5,
          title: 'ACT 0 · MEET PINKY PROMISE',
          detail: 'Walk down the candlelit aisle beneath the PROMISE PAL banner and speak with Pinky at the Pact Altar.',
        };
      }
      return {
        zone: 'town',
        x: 0,
        z: -22.2,
        title: 'ACT 0 · ANSWER THE SUMMONS',
        detail: "Enter Barnaby's Toys (North) and descend the Cellar Trapdoor to meet Pinky Promise.",
      };
    }
    if (this.act === 1) {
      if (this.act1Choice === 'none') {
        return {
          zone: 'town',
          x: -20.0,
          z: 3.0,
          title: 'ACT I · A HARMLESS BORROW',
          detail: "Visit Mrs. Holloway's Bakery (West) for her Silver Locket — or inspect Barnaby's Ledger for a way to deceive Pinky.",
        };
      }
      return {
        zone: 'catacombs',
        x: 0,
        z: -15.5,
        title: 'ACT I · DELIVER THE OFFERING',
        detail: "Return beneath Barnaby's Toys and place the locket on Pinky's Pact Altar.",
      };
    }
    if (this.act === 2) {
      if (this.braziersSnuffed.size < 3) {
        const remaining = ['brazier_1', 'brazier_2', 'brazier_3'].find((id) => !this.braziersSnuffed.has(id));
        const coords: Record<string, [number, number]> = {
          brazier_1: [18.0, -8.0],
          brazier_2: [19.6, -3.0],
          brazier_3: [18.0, 2.0],
        };
        const [bx, bz] = coords[remaining ?? 'brazier_1'];
        return {
          zone: 'town',
          x: bx,
          z: bz,
          title: `ACT II · SNUFF THE SANCTUARY (${this.braziersSnuffed.size}/3)`,
          detail: "Sneak into St. Jude's Chapel Graveyard (East) and extinguish the Sanctuary Braziers. Avoid Pinky's gaze.",
        };
      }
      return {
        zone: 'catacombs',
        x: 0,
        z: -15.5,
        title: 'ACT II · REPORT TO PINKY',
        detail: "Descend to Pinky's Catacombs beneath Barnaby's Toys.",
      };
    }
    if (this.act === 3) {
      return {
        zone: 'town',
        x: -7.6,
        z: 22.8,
        title: 'ACT III · CUT THE POWER',
        detail: 'Reach the Main Town Fuse Box by Hollowbrook Clinic (South). Obey Pinky—or reroute power & claim the Iron Shears at the Police Kiosk.',
      };
    }
    // Act 4 Finale
    if (this.floodlightRerouted && !this.catacombFloodlightOn) {
      return {
        zone: 'catacombs',
        x: -10.5,
        z: -4.0,
        title: 'FINALE · BLIND THE MONSTER',
        detail: "Descend into Pinky's Catacombs and throw the Catacomb Floodlight Switch on the west wall!",
      };
    }
    return {
      zone: 'catacombs',
      x: 0,
      z: -15.5,
      title: 'FINALE · THE PACT RECKONING',
      detail: this.canSeverPact()
        ? 'Reach the Pact Altar and sever the Crimson Ribbon to free Maya and yourself!'
        : 'Approach Pinky at the Pact Altar to face the final terms of your Pinky Promise.',
    };
  }

  getInteractables(zone: ZoneId): InteractablePoint[] {
    const list: InteractablePoint[] = [];

    if (zone === 'town') {
      list.push({
        id: 'cellar_hatch',
        zone: 'town',
        x: 0,
        z: -22.2,
        radius: 2.5,
        label: 'Descend into Promise Pal Catacombs',
        sublabel: 'Cellar Trapdoor',
      });

      if (!this.hasLedger) {
        list.push({
          id: 'barnabys_ledger',
          zone: 'town',
          x: -2.6,
          z: -16.2,
          radius: 2.4,
          label: "Inspect Barnaby's Ledger & Toy Locket",
          sublabel: 'Severance Relic (1/3)',
        });
      }

      if (this.act === 1 && this.act1Choice === 'none') {
        list.push({
          id: 'holloway_locket',
          zone: 'town',
          x: -20.0,
          z: 3.0,
          radius: 2.5,
          label: "Mrs. Holloway's Silver Locket",
          sublabel: 'Favor I Moral Choice',
        });
      }

      if (this.act >= 2 && !this.hasMusicBox) {
        list.push({
          id: 'music_box_relic',
          zone: 'town',
          x: 22.5,
          z: 5.4,
          radius: 2.5,
          label: 'Take Broken Promise Music Box',
          sublabel: 'Severance Relic (2/3)',
        });
      }

      if (this.act === 2) {
        const braziers: Array<[string, number, number]> = [
          ['brazier_1', 18.0, -8.0],
          ['brazier_2', 19.6, -3.0],
          ['brazier_3', 18.0, 2.0],
        ];
        for (const [id, bx, bz] of braziers) {
          if (!this.braziersSnuffed.has(id)) {
            list.push({
              id,
              zone: 'town',
              x: bx,
              z: bz,
              radius: 2.4,
              label:
                this.braziersSnuffed.size === 2
                  ? 'Final Sanctuary Brazier (Moral Choice)'
                  : 'Extinguish Sanctuary Brazier',
              sublabel: 'Favor II',
            });
          }
        }
      }

      if (this.act >= 2 && !this.hasIronShears) {
        list.push({
          id: 'iron_shears_relic',
          zone: 'town',
          x: -12.6,
          z: 19.4,
          radius: 2.6,
          label: "Take Barnaby's Cold-Iron Shears",
          sublabel: 'Severance Relic (3/3)',
        });
      }

      if (this.act === 3 && this.act3Choice === 'none') {
        list.push({
          id: 'town_fuse_box',
          zone: 'town',
          x: -7.6,
          z: 22.8,
          radius: 2.6,
          label: 'Main Town Fuse Breaker',
          sublabel: 'Favor III Moral Choice',
        });
      }
    } else {
      list.push({
        id: 'catacomb_exit',
        zone: 'catacombs',
        x: 0,
        z: 13.0,
        radius: 2.8,
        label: "Climb back to Barnaby's Toys",
        sublabel: 'Hollowbrook Surface',
      });

      list.push({
        id: 'pact_altar',
        zone: 'catacombs',
        x: 0,
        z: -15.5,
        radius: 3.3,
        label:
          this.act === 4
            ? 'Confront Pinky at the Pact Altar'
            : 'Speak with Pinky Promise',
        sublabel: 'Promise Pal Altar',
      });

      if (this.act === 4 && this.floodlightRerouted && !this.catacombFloodlightOn) {
        list.push({
          id: 'catacomb_floodlight',
          zone: 'catacombs',
          x: -10.5,
          z: -4.0,
          radius: 2.8,
          label: 'Throw Catacomb Floodlight Breaker',
          sublabel: 'Blind & Stun Pinky',
        });
      }
    }

    return list;
  }

  snapshot(): StorySnapshot {
    return {
      act: this.act,
      mayaPulse: Math.round(this.mayaPulse),
      corruption: this.corruption,
      resolve: this.resolve,
      relicsFound: this.relicsFound,
      townPowerCut: this.townPowerCut,
      floodlightRerouted: this.floodlightRerouted,
      catacombFloodlightOn: this.catacombFloodlightOn,
      braziersSnuffed: Array.from(this.braziersSnuffed),
      act1Choice: this.act1Choice,
      act2Choice: this.act2Choice,
      act3Choice: this.act3Choice,
      ending: this.ending,
    };
  }
}
