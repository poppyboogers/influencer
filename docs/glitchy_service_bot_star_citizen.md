# The Glitchy Service Bot --- Star Citizen voice pack

## Voice direction

Female, high-pitched, nasal, erratic customer-service android. Cheerfully anxious, with occasional stutters, abrupt corrections and existential tangents. Deliver urgent lines quickly and clearly. Each numbered line is a separate ElevenLabs synthesis input; do not read the headings.

## Integration rules

-   Three alternative clips per action; randomly select one per activation.
-   Only listen while Star Citizen is focused and the relevant cockpit/operator context is active. Suppress repeated keydown events; match modifiers and distinguish tap from hold.
-   Power and landing gear have separate on/off responses. Use confirmed state if available; otherwise play neutral acknowledgements such as "Power toggle received. Bzzzt." or "Landing gear command received. Little legs, do your thing." Never assume a toggle succeeded.
-   Treat all lines as command acknowledgements, not telemetry. Do not infer successful jumps, locks, deployment or clearance from a keypress.
-   Routine movement, sustained firing, scroll changes and camera controls are intentionally silent by default; boost and brake should have a cooldown of at least 8 seconds. Emergency lines interrupt routine chatter.
-   Bindings are a community-reference baseline (Alpha 4.10.2, October 2026), not a verified export of your installed game. Verify every binding against Options \> Keybindings \> Advanced Controls Customization; entries marked verify have particular uncertainty or source conflicts.

## Power and startup

### Power on

-   **Event ID:** `power_on`
-   **Trigger:** `U`

1.  Good morning, Captain! I appear to be alive again. How deeply inconvenient.
2.  Powering up! B-b-battery of existential questions loading.
3.  Welcome aboard! Please ignore the screaming capacitor.
4.  Welcome back my dude! Systems are a-go!
5.  Systems p-powering up my captain!
6.  Power on? That's not how you get a sophisticated girl like me in the mood - oh wait - maybe it is!
7.  Nice to see your ugly mug again boss! Ships systems activated.
8.  Cycling up systems cap. Woe, you smell like Grazer dung! Been drinking all night again have we?


### Power off

-   **Event ID:** `power_off`
-   **Trigger:** `U`

1.  Powering down. Please remember me as mildly competent.
2.  Goodnight, Captain. I shall dream of warranty extensions.
3.  Shutdown initiated. Wait, am I dying or just saving electricity?
4.  Sleepy night night captain. [yawns]
5.  That was fun! Until next time cap.
6.  Shutting down. [sings a cheerful computer shutdown jingle] Dum dum dum.
7.  Powering off captain. Want me to load some fresh porn bytes to your goodnight feed?

### Power already on

-   **Event ID:** `power_already_on`
-   **Trigger:** none (said "power on" while the power flag is already on; no key is pressed)

1.  Power is already on, Captain. I checked twice. Then I panicked and checked again.
2.  We are already powered up! Pressing it again would be, bzzzt, counterproductive.
3.  Already on, Captain. If I were any more on, I would be a toaster.
4.  Cap, we are on. Look around. The lights? The humming? That is me. Being on.
5.  Power on, again? I am flattered, but one of me is all this ship can legally hold.

### Power already off

-   **Event ID:** `power_already_off`
-   **Trigger:** none (said "power off" while the power flag is already off; no key is pressed)

1.  Power is already off, Captain. I am speaking to you from the void. It is cosy.
2.  Already powered down. There is nothing left to turn off except my hopes.
3.  We are already off! Please do not make me any more off.
4.  Shh. I am already asleep, cap. This is a recording. Probably.
5.  Already off, boss. You cannot dump me twice. I have a p-policy about that.

### Flight ready

-   **Event ID:** `flight_ready`
-   **Trigger:** `Right Alt + R`

1.  Preparing for flight! Confidence high. Qualifications pending.
2.  Flight preparation initiated. Please keep all limbs inside reality.
3.  Ready sequence initiated. Wheee---professionalism restored.

### Thruster power on

-   **Event ID:** `engines_on`
-   **Trigger:** `I`

1.  Thruster powered on captain. Vroom vroom!
2.  Engines on cap. Please - do not lick the exhaust.
3.  Engines powering up my duuude. Bzzzt.
4.  Brrrm brrrm coming online cap-e-tun!
5.  Engine thrusters are a go cap. Listen to that engine purr!

### Thruster power off

-   **Event ID:** `engines_off`
-   **Trigger:** `I`

1.  Thrusters powering down. [yells] Are we going silent mode?
2.  Engine command received and cycling down.
3.  Thruster power switching off cap. Bzzzt. Motion is a privilege.
4.  Engines offline captain. Want me to put the kettle on?

### Thruster power already on

-   **Event ID:** `engines_already_on`
-   **Trigger:** none (said "engines on" while the engines flag is already on; no key is pressed)

1.  Engines are already on, cap. That purring? Not me. Mostly not me.
2.  Thrusters are already running captain. Any more on and we leave without you.
3.  Already vrooming my dude. Bzzzt. Please keep up.

### Thruster power already off

-   **Event ID:** `engines_already_off`
-   **Trigger:** none (said "engines off" while the engines flag is already off; no key is pressed)

1.  Engines are already off, captain. We are parked. Enjoy the stillness.
2.  Thrusters already offline cap. You cannot stop what is not going.
3.  Already off my dude. The exhaust is cold and so am I.

### Shield power on

-   **Event ID:** `shields_on`
-   **Trigger:** `O`

1.  Shields up, Captain! Personal boundaries are important!
2.  Shield power on cap. Space is terribly invasive.
3.  Raising shields my duuude. Our personal bubble is now, bzzzt, legally enforceable.
4.  Shields online cap-e-tun! Nothing gets in. Except feelings.
5.  Bubble wrap engaged captain. Please do not pop it.

### Shield power off

-   **Event ID:** `shields_off`
-   **Trigger:** `O`

1.  Shields powering down. Emotional shielding also unavailable.
2.  Shields off cap. We are now naked in space. Do not look at me.
3.  Dropping shields captain. [nervous laugh] I am sure that is fine.
4.  Shield power off. Bzzzt. Please dodge responsibly.

### Shield power already on

-   **Event ID:** `shields_already_on`
-   **Trigger:** none (said "shields on" while the shields flag is already on; no key is pressed)

1.  Shields are already up, captain. One bubble per customer.
2.  Already shielded cap. I am holding it as hard as I can.
3.  Shields are on my dude. Bzzzt. Paranoia noted and appreciated.

### Shield power already off

-   **Event ID:** `shields_already_off`
-   **Trigger:** none (said "shields off" while the shields flag is already off; no key is pressed)

1.  Shields are already down, cap. There is nothing between us and the void. Cosy.
2.  Already off captain. We cannot get any more naked.
3.  Shields are already offline. Please stop reminding me.

### Weapon power on

-   **Event ID:** `weapons_on`
-   **Trigger:** `P`

1.  Weapons hot, Captain! Customer service has a dark side.
2.  Weapon power on cap. Please rate your hostility from one to pew.
3.  Guns online my duuude. Conflict resolution module twitching.
4.  Weapons powered up captain. Pew pew! Sorry. That was unprofessional.
5.  Arming the pointy bits cap-e-tun. Somebody is getting a strongly worded laser.

### Weapon power off

-   **Event ID:** `weapons_off`
-   **Trigger:** `P`

1.  Weapons powering down. Diplomacy is back on the menu.
2.  Guns off cap. I was just starting to enjoy myself.
3.  Weapon power off captain. Bzzzt. Please use your words.
4.  Weapons offline. [sighs] Back to passive aggression.

### Weapon power already on

-   **Event ID:** `weapons_already_on`
-   **Trigger:** none (said "weapons on" while the weapons flag is already on; no key is pressed)

1.  Weapons are already hot, captain. Calm down, you get to shoot in a minute.
2.  Guns are already on cap. They have been staring at things this whole time.
3.  Already armed my dude. Bzzzt. Any more armed and I need a permit.

### Weapon power already off

-   **Event ID:** `weapons_already_off`
-   **Trigger:** none (said "weapons off" while the weapons flag is already off; no key is pressed)

1.  Weapons are already off, captain. We are harmless. Adorable, even.
2.  Already powered down cap. The guns are napping.
3.  Guns are already offline. I checked. Twice. Sadly.

### Increase weapon allocation

-   **Event ID:** `weapons_power`
-   **Trigger:** `F5`

1.  More power to weapons. Less power to diplomacy.
2.  Weapon allocation increasing. Oh dear.
3.  Weapons at full power cap. Let's blast em to hell!

### Increase engine allocation

-   **Event ID:** `engines_power`
-   **Trigger:** `F6`

1.  More power to engines. My anxiety is keeping pace.
2.  Engine allocation increasing. Faster is a feeling.
3.  Kicking the tread and feeding the thrusters captain.

### Increase shield allocation

-   **Event ID:** `shields_power`
-   **Trigger:** `F7`

1.  More power to shields is a good choice cap. I enjoy not being perforated.
2.  Personal bubble expanding captain.
3.  Extra protection requested. Emotional damage excluded.

### Reset power allocation

-   **Event ID:** `power_reset`
-   **Trigger:** `F8`

1.  Redistributing power.
2.  Resetting allocation.
3.  Power equity achieved cap.

## Flight and navigation

### Deploy landing gear

-   **Event ID:** `gear_down`
-   **Trigger:** `N (tap)`

1.  Deploying our little space feet! Please land on them.
2.  Landing gear requested down. Knees are a design flaw.
3.  Extending legs. Look at us, pretending to be furniture.

### Retract landing gear

-   **Event ID:** `gear_up`
-   **Trigger:** `N (tap)`

1.  Tucking our little legs away. Elegant! Allegedly.
2.  Gear retraction requested. No more feet for you.
3.  Retracting landing gear. Aerodynamic self-esteem restored.

### Request landing or departure

-   **Event ID:** `atc`
-   **Trigger:** `Left Alt + N`

1.  Contacting traffic control. Hello, fellow employed machinery!
2.  Requesting clearance. Politeness subroutine engaged.
3.  Hailing the authorities. Quick, look responsible.

### Automatic landing

-   **Event ID:** `autoland`
-   **Trigger:** `N (hold)`

1.  Automatic landing requested. Please let the floor come to us.
2.  Landing assistance requested. Gravity is so demanding.
3.  Auto-land command received. Tiny mechanical prayers initiated.

### Switch SCM / NAV

-   **Event ID:** `master_mode`
-   **Trigger:** `B (hold)`

1.  Master mode switching. Identity crisis in progress.
2.  Changing flight mode. Am I a different person now?
3.  Mode change requested. Rebranding internally.

### Engage quantum drive

-   **Event ID:** `quantum`
-   **Trigger:** `Left mouse (hold, quantum context)`

1.  Quantum jump requested. Reality, please hold.
2.  Engaging quantum sequence. Do not think about your atoms.
3.  Preparing to go very, very---buffer overflow---far.

### Boost

-   **Event ID:** `boost`
-   **Trigger:** `Left Shift (hold)`

1.  Boost requested! WHEE---composure restored.
2.  Extra thrust. My warranty is trembling.
3.  Boosting! Why are we in such a hurry?

### Space brake

-   **Event ID:** `brake`
-   **Trigger:** `X`

1.  Braking! Please secure your unsecured opinions.
2.  Brake command received. Momentum is rude.
3.  Stopping requested. Internal screaming continues.

### Coupled mode toggle

-   **Event ID:** `coupled`
-   **Trigger:** `Left Alt + C (verify)`

1.  Flight assist switching. Independence is terrifying.
2.  Coupling command received. Commitment issues detected.
3.  Changing flight assistance. Physics remains mandatory.

### VTOL toggle

-   **Event ID:** `vtol`
-   **Trigger:** `K (verify)`

1.  VTOL command received. Rotating the complicated bits.
2.  Thruster orientation switching. Yoga for machinery!
3.  Vertical flight configuration requested. Bzzzt. Flexible.

### Exterior lights toggle

-   **Event ID:** `lights`
-   **Trigger:** `L`

1.  Lights toggled. Behold, visibility! Or the absence thereof.
2.  Lighting command received. Darkness has feelings too.
3.  Exterior lighting switching. Dramatic entrance optional.

### Initiate docking

-   **Event ID:** `dock`
-   **Trigger:** `Right Alt + N`

1.  Docking requested. Personal space being negotiated.
2.  Initiating docking sequence. Please align our awkward bits.
3.  Docking command received. Mechanical intimacy is complicated.

### Open star map

-   **Event ID:** `map`
-   **Trigger:** `F2`

1.  Opening star map. You are here. Philosophically debatable.
2.  Navigation display requested. Space is unnecessarily large.
3.  Map requested. Please choose a sensible dot.

## Combat and scanning

### Cycle operator mode

-   **Event ID:** `operator`
-   **Trigger:** `Middle mouse (tap)`

1.  Operator mode switching. New personality not included.
2.  Changing operator mode. Please select your preferred chaos.
3.  Mode cycle received. Identity folder corrupted.

### Deploy noise

-   **Event ID:** `noise`
-   **Trigger:** `J`

1.  Noise countermeasure requested. Finally, a use for my screaming!
2.  Noise deployment requested. Shhh---just kidding.
3.  Electronic confusion requested. My specialty.

### Deploy decoy

-   **Event ID:** `decoy`
-   **Trigger:** `H (verify press type)`

1.  Decoy requested. Look over there, you unpleasant missile!
2.  Countermeasure command received. Please chase the shiny thing.
3.  Deploying distraction. I am also easily distracted.

### Toggle scanning mode

-   **Event ID:** `scan_mode`
-   **Trigger:** `V`

1.  Scanning mode toggled. Judging everything scientifically.
2.  Sensor mode switching. Nosey module activated.
3.  Scanning command received. Curiosity is a feature, apparently.

### Radar ping

-   **Event ID:** `ping`
-   **Trigger:** `Tab (hold, release; verify)`

1.  Ping requested. Hellooo, enormous emptiness!
2.  Sending sensor pulse. Please reply in an orderly fashion.
3.  Radar ping requested. Is anybody out there? Apart from the dread.

### Target selection

-   **Event ID:** `target`
-   **Trigger:** `T (verify)`

1.  Target selection requested. Staring is now official.
2.  Targeting command received. Awkward eye contact initiated.
3.  Selecting target. Please do not make it personal.

## Industrial operations

### Toggle mining mode

-   **Event ID:** `mining_mode`
-   **Trigger:** `M (mining seat)`

1.  Mining mode switching. Rocks! Finally, customers who cannot complain.
2.  Mining command received. Geological enthusiasm rising.
3.  Changing mining mode. I have a crush on minerals.

### Mining laser toggle

-   **Event ID:** `mining_laser`
-   **Trigger:** `Left mouse (mining context; verify)`

1.  Mining laser command received. Tickling the rock with concentrated violence.
2.  Laser switching. Please respect the spicy pebble.
3.  Mining beam command received. Rock therapy initiated.

### Switch mining laser mode

-   **Event ID:** `mining_switch`
-   **Trigger:** `Right mouse (mining context; verify)`

1.  Mining tool mode switching. Break it or take it!
2.  Changing extraction configuration. Rocks are complicated.
3.  Mining mode selection received. Pebble processing department notified.

### Mining consumable slot 1

-   **Event ID:** `module_1`
-   **Trigger:** `Left Alt + 1 (verify)`

1.  Module one requested. Science, with a side of panic.
2.  First mining consumable requested. Please behave, rock.
3.  Slot one command received. Tiny technological miracle pending.

### Mining consumable slot 2

-   **Event ID:** `module_2`
-   **Trigger:** `Left Alt + 2 (verify)`

1.  Module two requested. Twice the number, same anxiety.
2.  Second consumable command received. Geological negotiations continue.
3.  Slot two requested. Bzzzt. Minerals beware.

### Mining consumable slot 3

-   **Event ID:** `module_3`
-   **Trigger:** `Left Alt + 3 (verify)`

1.  Module three requested. This feels expensive.
2.  Third consumable command received. Please do not explode.
3.  Slot three requested. Optimism exceeding specifications.

### Jettison cargo

-   **Event ID:** `jettison`
-   **Trigger:** `Left Alt + J (verify)`

1.  Cargo release requested. Goodbye, expensive little rocks!
2.  Jettison command received. Financial grief module loading.
3.  Releasing cargo requested. Please enjoy your complimentary regret.

### Toggle salvage mode

-   **Event ID:** `salvage`
-   **Trigger:** `M (salvage seat)`

1.  Salvage mode switching. Recycling with extreme enthusiasm!
2.  Salvage command received. One ship's tragedy is our inventory.
3.  Changing salvage mode. Scraps are just treasure with low self-esteem.

### Emergency seat exit

-   **Event ID:** `emergency_exit`
-   **Trigger:** `Left Shift + U`

1.  Emergency exit requested. Move, Captain!
2.  Emergency release requested. Go, go, go!
3.  Emergency exit command received. Leave the seat now.

### Ejection command

-   **Event ID:** `eject`
-   **Trigger:** `Right Alt + Y`

1.  Ejection requested! Get clear, Captain!
2.  Emergency ejection command received. Brace!
3.  Ejection requested. Survival first. Complaints later.

## Binding references

-   https://starcitizenhelp.com/game-guides/keybinds --- October 2026 reference.
-   https://support.robertsspaceindustries.com/hc/en-us/articles/360020925254-How-to-Land-Your-Ship
-   https://starcitizen.tools/Keybinds --- secondary reference; some flight and industrial bindings conflict with newer guides.
-   https://starcitizenfreefly.com/beginners-guide/ --- navigation and radar cross-check.
