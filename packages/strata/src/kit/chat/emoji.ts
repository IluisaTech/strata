/**
 * The emoji set the pickers offer: every single-character emoji in Unicode
 * 16 (RGI), grouped as Slack's and Discord's pickers group them, each with
 * its shortcodes. The first name is the one shown (`:thumbsup:` style, the
 * common Slack alias where there is one); the rest are searched too.
 * Generated from Unicode character names plus a hand-kept alias list; no
 * skin-tone, flag or joined (ZWJ) sequences yet.
 */
// One line per emoji: "<emoji> <name> <name>…"; "#<group>" starts a group.
const RAW = `#Smileys
😀 grinning grinning_face
😁 grin grinning_face_with_smiling_eyes
😂 joy face_with_tears_of_joy
😃 smiley smiling_face_with_open_mouth
😄 smile smiling_face_with_open_mouth_and_smiling_eyes
😅 sweat_smile smiling_face_with_open_mouth_and_cold_sweat
😆 laughing satisfied smiling_face_with_open_mouth_and_tightly_closed_eyes
😇 innocent smiling_face_with_halo
😈 smiling_face_with_horns
😉 wink winking_face
😊 blush smiling_face_with_smiling_eyes
😋 yum face_savouring_delicious_food
😌 relieved relieved_face
😍 heart_eyes smiling_face_with_heart_shaped_eyes
😎 sunglasses cool smiling_face_with_sunglasses
😏 smirk smirking_face
😐 neutral_face
😑 expressionless expressionless_face
😒 unamused unamused_face
😓 sweat face_with_cold_sweat
😔 pensive pensive_face
😕 confused confused_face
😖 confounded confounded_face
😗 kissing_face
😘 kissing_heart face_throwing_a_kiss
😙 kissing_face_with_smiling_eyes
😚 kissing_face_with_closed_eyes
😛 stuck_out_tongue face_with_stuck_out_tongue
😜 stuck_out_tongue_winking_eye face_with_stuck_out_tongue_and_winking_eye
😝 face_with_stuck_out_tongue_and_tightly_closed_eyes
😞 disappointed disappointed_face
😟 worried worried_face
😠 angry angry_face
😡 rage pouting_face
😢 cry crying_face
😣 persevering_face
😤 triumph face_with_look_of_triumph
😥 disappointed_but_relieved_face
😦 frowning_face_with_open_mouth
😧 anguished_face
😨 fearful_face
😩 weary weary_face
😪 sleepy sleepy_face
😫 tired_face
😬 grimacing grimacing_face
😭 sob loudly_crying_face
😮 open_mouth face_with_open_mouth
😯 hushed_face
😰 face_with_open_mouth_and_cold_sweat
😱 scream face_screaming_in_fear
😲 astonished astonished_face
😳 flushed flushed_face
😴 sleeping sleeping_face
😵 dizzy_face
😶 no_mouth face_without_mouth
😷 mask face_with_medical_mask
😸 grinning_cat_face_with_smiling_eyes
😹 cat_face_with_tears_of_joy
😺 smiling_cat_face_with_open_mouth
😻 smiling_cat_face_with_heart_shaped_eyes
😼 cat_face_with_wry_smile
😽 kissing_cat_face_with_closed_eyes
😾 pouting_cat_face
😿 crying_cat_face
🙀 weary_cat_face
🙁 slightly_frowning_face
🙂 slightly_smiling_face
🙃 upside_down_face
🙄 roll_eyes face_with_rolling_eyes
🙅 no_good face_with_no_good_gesture
🙆 ok_woman face_with_ok_gesture
🙇 person_bowing_deeply
🙈 see_no_evil see_no_evil_monkey
🙉 hear_no_evil hear_no_evil_monkey
🙊 speak_no_evil speak_no_evil_monkey
🙋 raising_hand happy_person_raising_one_hand
🙌 raised_hands person_raising_both_hands_in_celebration
🙍 person_frowning
🙎 person_with_pouting_face
🙏 pray thanks person_with_folded_hands
🤐 zipper_mouth_face
🤑 money_mouth_face
🤒 face_with_thermometer
🤓 nerd_face
🤔 thinking thinking_face
🤕 face_with_head_bandage
🤖 robot robot_face
🤗 hugs hugging_face
🤠 face_with_cowboy_hat
🤡 clown_face
🤢 nauseated_face
🤤 drooling_face
🤥 lying_face
🤦 facepalm face_palm
🤧 sneezing_face
🤨 face_with_one_eyebrow_raised
🤩 star_struck grinning_face_with_star_eyes
🤪 zany_face grinning_face_with_one_large_and_one_small_eye
🤫 shushing_face face_with_finger_covering_closed_lips
🤬 cursing_face serious_face_with_symbols_covering_mouth
🤭 hand_over_mouth smiling_face_with_smiling_eyes_and_hand_covering_mouth
🤮 face_with_open_mouth_vomiting
🤯 exploding_head shocked_face_with_exploding_head
🥰 smiling_face_with_3_hearts smiling_face_with_smiling_eyes_and_three_hearts
🥱 yawning_face
🥲 smiling_face_with_tear
🥳 partying_face party face_with_party_horn_and_party_hat
🥴 face_with_uneven_eyes_and_wavy_mouth
🥵 overheated_face
🥶 freezing_face
🥸 disguised_face
🥹 face_holding_back_tears
🥺 pleading_face face_with_pleading_eyes
🦁 lion_face
🦄 unicorn unicorn_face
🦊 fox_face
🦒 giraffe_face
🦓 zebra_face
🧐 monocle_face face_with_monocle
🌬️ wind_blowing_face
🐭 mouse_face
🐮 cow_face
🐯 tiger_face
🐰 rabbit_face
🐱 cat cat_face
🐲 dragon_face
🐴 horse_face
🐵 monkey_face
🐶 dog dog_face
🐷 pig_face
🐸 frog_face
🐹 hamster_face
🐺 wolf_face
🐻 bear_face
🐼 panda_face
💆 face_massage
🫠 melting_face
🫡 saluting_face salute
🫢 face_with_open_eyes_and_hand_over_mouth
🫣 face_with_peeking_eye
🫤 face_with_diagonal_mouth
🫥 dotted_line_face
🫨 shaking_face
🫩 face_with_bags_under_eyes
☹️ white_frowning_face
☺️ white_smiling_face
#People
🤌 pinched_fingers
🤍 white_heart
🤎 brown_heart
🤏 pinching_hand
🤙 call_me_hand
🤚 raised_back_of_hand
🤛 left_facing_fist
🤜 right_facing_fist
🤝 handshake
🤞 crossed_fingers hand_with_index_and_middle_fingers_crossed
🤟 love_you_gesture i_love_you_hand_sign
🤰 pregnant_woman
🤳 selfie
🤴 prince
🤵 man_in_tuxedo
🤸 person_doing_cartwheel
🤾 handball
🥷 ninja
🦴 bone
🦵 leg
🦶 foot
🦷 tooth
🦻 ear_with_hearing_aid
🦿 mechanical_leg
🧌 troll
🧍 standing_person
🧎 kneeling_person
🧏 deaf_person
🧔 bearded_person
🧕 person_with_headscarf
🧖 person_in_steamy_room
🧗 person_climbing
🧘 person_in_lotus_position
🧚 fairy
🧛 vampire
🧜 merperson
🧝 elf
🧞 genie
🧟 zombie
🧠 brain
🧡 orange_heart
🌽 ear_of_maize
🌾 ear_of_rice
🍖 meat_on_bone
🍗 poultry_leg
🍵 teacup_without_handle
🍼 baby_bottle
🐤 baby_chick
🐥 front_facing_baby_chick
🐽 pig_nose
👀 eyes
👁️ eye
👂 ear
👃 nose
👄 mouth
👅 tongue
👆 point_up_2 white_up_pointing_backhand_index
👇 point_down white_down_pointing_backhand_index
👈 point_left white_left_pointing_backhand_index
👉 point_right white_right_pointing_backhand_index
👊 punch facepunch fisted_hand_sign
👋 wave waving_hand_sign
👌 ok_hand ok_hand_sign
👍 +1 thumbsup thumbs_up_sign
👎 -1 thumbsdown thumbs_down_sign
👏 clap clapping_hands_sign
👐 open_hands open_hands_sign
👒 womans_hat
👚 womans_clothes
👡 womans_sandal
👦 boy
👧 girl
👨 man
👩 woman
👪 family
👫 man_and_woman_holding_hands
👬 two_men_holding_hands
👭 two_women_holding_hands
👯 woman_with_bunny_ears
👱 person_with_blond_hair
👲 man_with_gua_pi_mao
👳 man_with_turban
👴 older_man
👵 older_woman
👶 baby
👷 construction_worker
👸 princess
👼 baby_angel
💁 information_desk_person
💂 guardsman
💋 kiss_mark
💏 kiss
💑 couple_with_heart
💓 beating_heart
💔 broken_heart
💖 sparkling_heart
💗 growing_heart
💙 blue_heart
💚 green_heart
💛 yellow_heart
💜 purple_heart
💻 computer laptop personal_computer
🕴️ man_in_business_suit_levitating
🕺 man_dancing
🖐️ raised_hand_with_fingers_splayed
🖕 reversed_hand_with_middle_finger_extended
🖖 vulcan_salute raised_hand_with_part_between_middle_and_ring_fingers
🖤 black_heart
🚅 high_speed_train_with_bullet_nose
🚎 trolleybus
🚼 baby_symbol
🛒 shopping_trolley
🩵 light_blue_heart
🩶 grey_heart
🩷 pink_heart
🪥 toothbrush
🪭 folding_hand_fan
🪯 khanda
🫀 anatomical_heart
🫁 lungs
🫂 people_hugging
🫃 pregnant_man
🫄 pregnant_person
🫅 person_with_crown
🫆 fingerprint
🫰 hand_with_index_finger_and_thumb_crossed
🫱 rightwards_hand
🫲 leftwards_hand
🫳 palm_down_hand
🫴 palm_up_hand
🫶 heart_hands
🫷 leftwards_pushing_hand
🫸 rightwards_pushing_hand
☠️ skull_and_crossbones
⛹️ person_with_ball
✊ fist raised_fist
✋ hand raised_hand
✌️ v victory victory_hand
✍️ writing_hand
❤️ heart heavy_black_heart
#Animals & nature
🥀 wilted_flower
🥐 croissant
🥬 leafy_green
🦀 crab
🦂 scorpion
🦃 turkey
🦅 eagle
🦆 duck
🦇 bat
🦈 shark
🦉 owl
🦋 butterfly
🦌 deer
🦍 gorilla
🦎 lizard
🦏 rhinoceros
🦐 shrimp
🦑 squid
🦔 hedgehog
🦕 sauropod
🦖 t_rex
🦗 cricket
🦘 kangaroo
🦙 llama
🦚 peacock
🦛 hippopotamus
🦜 parrot
🦝 raccoon
🦞 lobster
🦟 mosquito
🦠 microbe
🦡 badger
🦢 swan
🦣 mammoth
🦤 dodo
🦥 sloth
🦦 otter
🦧 orangutan
🦨 skunk
🦩 flamingo
🦪 oyster
🦫 beaver
🦬 bison
🦭 seal
🦮 guide_dog
🌰 chestnut
🌱 seedling
🌲 evergreen_tree
🌳 deciduous_tree
🌴 palm_tree
🌵 cactus
🌶️ hot_pepper
🌷 tulip
🌸 cherry_blossom
🌹 rose
🌺 hibiscus
🌻 sunflower
🌼 blossom
🌿 herb
🍀 four_leaf_clover
🍁 maple_leaf
🍂 fallen_leaf
🍃 leaf_fluttering_in_wind
🍄 mushroom
🍥 fish_cake_with_swirl_design
🎄 christmas_tree
🎋 tanabata_tree
🎣 fishing_pole_and_fish
🎴 flower_playing_cards
🏏 cricket_bat_and_ball
🏵️ rosette
🐀 rat
🐁 mouse
🐂 ox
🐃 water_buffalo
🐄 cow
🐅 tiger
🐆 leopard
🐇 rabbit
🐈 cat
🐉 dragon
🐊 crocodile
🐋 whale
🐌 snail
🐍 snake
🐎 horse
🐏 ram
🐐 goat
🐑 sheep
🐒 monkey
🐓 rooster
🐔 chicken
🐕 dog
🐖 pig
🐗 boar
🐘 elephant
🐙 octopus
🐚 spiral_shell
🐛 bug
🐜 ant
🐝 honeybee
🐞 lady_beetle
🐟 fish
🐠 tropical_fish
🐡 blowfish
🐢 turtle
🐣 hatching_chick
🐦 bird
🐧 penguin
🐨 koala
🐩 poodle
🐪 dromedary_camel
🐫 bactrian_camel
🐬 dolphin
🐳 spouting_whale
🐾 paw_prints
🐿️ chipmunk
💮 white_flower
🕷️ spider
🕸️ spider_web
🪆 nesting_dolls
🪰 fly
🪱 worm
🪲 beetle
🪳 cockroach
🪴 potted_plant
🪵 wood
🪶 feather
🪷 lotus
🪸 coral
🪹 empty_nest
🪺 nest_with_eggs
🪻 hyacinth
🪼 jellyfish
🪽 wing
🪾 leafless_tree
🪿 goose
☘️ shamrock
♟️ black_chess_pawn
#Food & drink
🥑 avocado
🥒 cucumber
🥓 bacon
🥔 potato
🥕 carrot
🥖 baguette_bread
🥗 green_salad
🥘 shallow_pan_of_food
🥙 stuffed_flatbread
🥚 egg
🥛 glass_of_milk
🥜 peanuts
🥝 kiwifruit
🥞 pancakes
🥟 dumpling
🥠 fortune_cookie
🥡 takeout_box
🥢 chopsticks
🥣 bowl_with_spoon
🥤 cup_with_straw
🥥 coconut
🥦 broccoli
🥧 pie
🥨 pretzel
🥩 cut_of_meat
🥪 sandwich
🥫 canned_food
🥭 mango
🥮 moon_cake
🥯 bagel
🧀 cheese_wedge
🧁 cupcake
🧂 salt_shaker
🧃 beverage_box
🧄 garlic
🧅 onion
🧆 falafel
🧇 waffle
🧈 butter
🧉 mate_drink
🧊 ice_cube
🧋 bubble_tea
🌭 hot_dog
🌮 taco
🌯 burrito
🍅 tomato
🍆 aubergine
🍇 grapes
🍈 melon
🍉 watermelon
🍊 tangerine
🍋 lemon
🍌 banana
🍍 pineapple
🍎 red_apple
🍏 green_apple
🍐 pear
🍑 peach
🍒 cherries
🍓 strawberry
🍔 hamburger
🍕 pizza slice_of_pizza
🍘 rice_cracker
🍙 rice_ball
🍚 cooked_rice
🍛 curry_and_rice
🍜 steaming_bowl
🍝 spaghetti
🍞 bread
🍟 french_fries
🍠 roasted_sweet_potato
🍡 dango
🍢 oden
🍣 sushi
🍤 fried_shrimp
🍦 soft_ice_cream
🍧 shaved_ice
🍨 ice_cream
🍩 doughnut
🍪 cookie
🍫 chocolate_bar
🍬 candy
🍭 lollipop
🍮 custard
🍯 honey_pot
🍰 shortcake
🍱 bento_box
🍲 pot_of_food
🍳 cooking
🍴 fork_and_knife
🍶 sake_bottle_and_cup
🍷 wine_glass
🍸 cocktail_glass
🍹 tropical_drink
🍺 beer beer_mug
🍻 beers clinking_beer_mugs
🍽️ fork_and_knife_with_plate
🍾 bottle_with_popping_cork
🍿 popcorn
🫐 blueberries
🫑 bell_pepper
🫒 olive
🫓 flatbread
🫔 tamale
🫕 fondue
🫖 teapot
🫗 pouring_liquid
🫘 beans
🫙 jar
🫚 ginger_root
🫛 pea_pod
🫜 root_vegetable
🫟 splatter
#Travel & places
🌀 cyclone
🌂 closed_umbrella
🌄 sunrise_over_mountains
🌇 sunset_over_buildings
🌈 rainbow
🌉 bridge_at_night
🌊 water_wave
🌋 volcano
🌍 earth_globe_europe_africa
🌎 earth_globe_americas
🌏 earth_globe_asia_australia
🌐 globe_with_meridians
🌑 new_moon_symbol
🌒 waxing_crescent_moon_symbol
🌓 first_quarter_moon_symbol
🌔 waxing_gibbous_moon_symbol
🌕 full_moon_symbol
🌖 waning_gibbous_moon_symbol
🌗 last_quarter_moon_symbol
🌘 waning_crescent_moon_symbol
🌙 crescent_moon
🌚 new_moon_with_face
🌛 first_quarter_moon_with_face
🌜 last_quarter_moon_with_face
🌝 full_moon_with_face
🌞 sun_with_face
🌟 star2 glowing_star
🌠 shooting_star
🌡️ thermometer
🌤️ white_sun_with_small_cloud
🌥️ white_sun_behind_cloud
🌦️ white_sun_behind_cloud_with_rain
🌧️ cloud_with_rain
🌨️ cloud_with_snow
🌩️ cloud_with_lightning
🌪️ cloud_with_tornado
🌫️ fog
🎑 moon_viewing_ceremony
🎪 circus_tent
🏂 snowboarder
🏎️ racing_car
🏔️ snow_capped_mountain
🏕️ camping
🏖️ beach_with_umbrella
🏗️ building_construction
🏘️ house_buildings
🏙️ cityscape
🏚️ derelict_house_building
🏛️ classical_building
🏜️ desert
🏝️ desert_island
🏞️ national_park
🏟️ stadium
🏠 house_building
🏡 house_with_garden
🏢 office_building
🏣 japanese_post_office
🏤 european_post_office
🏥 hospital
🏦 bank
🏧 automated_teller_machine
🏨 hotel
🏩 love_hotel
🏪 convenience_store
🏫 school
🏬 department_store
🏭 factory
🏮 izakaya_lantern
🏯 japanese_castle
🏰 european_castle
💧 droplet
🔁 clockwise_rightwards_and_leftwards_open_circle_arrows
🔂 clockwise_rightwards_and_leftwards_open_circle_arrows_with_circled_one_overlay
🔃 clockwise_downwards_and_upwards_open_circle_arrows
🔄 anticlockwise_downwards_and_upwards_open_circle_arrows
🔉 speaker_with_one_sound_wave
🔥 fire
🔯 six_pointed_star_with_middle_dot
🕌 mosque
🕍 synagogue
🕐 clock_face_one_oclock
🕑 clock_face_two_oclock
🕒 clock_face_three_oclock
🕓 clock_face_four_oclock
🕔 clock_face_five_oclock
🕕 clock_face_six_oclock
🕖 clock_face_seven_oclock
🕗 clock_face_eight_oclock
🕘 clock_face_nine_oclock
🕙 clock_face_ten_oclock
🕚 clock_face_eleven_oclock
🕛 clock_face_twelve_oclock
🕜 clock_face_one_thirty
🕝 clock_face_two_thirty
🕞 clock_face_three_thirty
🕟 clock_face_four_thirty
🕠 clock_face_five_thirty
🕡 clock_face_six_thirty
🕢 clock_face_seven_thirty
🕣 clock_face_eight_thirty
🕤 clock_face_nine_thirty
🕥 clock_face_ten_thirty
🕦 clock_face_eleven_thirty
🕧 clock_face_twelve_thirty
🕰️ mantelpiece_clock
🖋️ lower_left_fountain_pen
🗺️ world_map
🗻 mount_fuji
🗼 tokyo_tower
🗽 statue_of_liberty
🗾 silhouette_of_japan
🗿 moyai
🚀 rocket ship
🚁 helicopter
🚂 steam_locomotive
🚃 railway_car
🚄 high_speed_train
🚆 train
🚇 metro
🚈 light_rail
🚉 station
🚊 tram
🚋 tram_car
🚌 bus
🚍 oncoming_bus
🚏 bus_stop
🚐 minibus
🚑 ambulance
🚒 fire_engine
🚓 police_car
🚔 oncoming_police_car
🚕 taxi
🚖 oncoming_taxi
🚗 automobile
🚘 oncoming_automobile
🚙 recreational_vehicle
🚚 delivery_truck
🚛 articulated_lorry
🚜 tractor
🚝 monorail
🚞 mountain_railway
🚟 suspension_railway
🚠 mountain_cableway
🚡 aerial_tramway
🚢 ship
🚣 rowboat
🚤 speedboat
🚥 horizontal_traffic_light
🚦 vertical_traffic_light
🚧 construction construction_sign
🚨 rotating_light police_cars_revolving_light
🚩 triangular_flag_on_post
🚪 door
🚫 no_entry_sign
🚬 smoking_symbol
🚭 no_smoking_symbol
🚮 put_litter_in_its_place_symbol
🚯 do_not_litter_symbol
🚰 potable_water_symbol
🚱 non_potable_water_symbol
🚲 bicycle
🚳 no_bicycles
🚴 bicyclist
🚵 mountain_bicyclist
🚶 pedestrian
🚷 no_pedestrians
🚸 children_crossing
🚹 mens_symbol
🚺 womens_symbol
🚻 restroom
🚽 toilet
🚾 water_closet
🚿 shower
🛀 bath
🛁 bathtub
🛂 passport_control
🛃 customs
🛄 baggage_claim
🛅 left_luggage
🛋️ couch_and_lamp
🛌 sleeping_accommodation
🛍️ shopping_bags
🛎️ bellhop_bell
🛏️ bed
🛐 place_of_worship
🛑 octagonal_sign
🛕 hindu_temple
🛖 hut
🛗 elevator
🛜 wireless
🛝 playground_slide
🛞 wheel
🛟 ring_buoy
🛠️ hammer_and_wrench
🛡️ shield
🛢️ oil_drum
🛣️ motorway
🛤️ railway_track
🛥️ motor_boat
🛩️ small_airplane
🛫 airplane_departure
🛬 airplane_arriving
🛰️ satellite
🛳️ passenger_ship
🛴 scooter
🛵 motor_scooter
🛶 canoe
🛷 sled
🛸 flying_saucer
🛹 skateboard
🛺 auto_rickshaw
🛻 pickup_truck
🛼 roller_skate
☀️ sunny black_sun_with_rays
☁️ cloud
☂️ umbrella
☃️ snowman
☄️ comet
☔ umbrella_with_rain_drops
☪️ star_and_crescent
♨️ hot_springs
⚓ anchor
⚡ zap high_voltage_sign
⛄ snowman_without_snow
⛅ sun_behind_cloud
⛈️ thunder_cloud_and_rain
⛪ church
⛰️ mountain
⛱️ umbrella_on_ground
⛲ fountain
⛵ sailboat
⛺ tent
⛽ fuel_pump
✈️ airplane
✡️ star_of_david
✨ sparkles
✴️ eight_pointed_black_star
❄️ snowflake
⌚ watch
⌛ hourglass
⏰ alarm_clock
⏱️ stopwatch
⏲️ timer_clock
⏳ hourglass_flowing_sand hourglass_with_flowing_sand
⭐ star white_medium_star
#Activities
🤺 fencer
🤼 wrestlers
🤽 water_polo
🤿 diving_mask
🥁 drum_with_drumsticks
🥂 clinking_glasses
🥃 tumbler_glass
🥄 spoon
🥅 goal_net
🥇 first_place_medal
🥈 second_place_medal
🥉 third_place_medal
🥊 boxing_glove
🥋 martial_arts_uniform
🥌 curling_stone
🥍 lacrosse_stick_and_ball
🥎 softball
🥏 flying_disc
🧩 jigsaw_puzzle_piece
🧵 spool_of_thread
🧶 ball_of_yarn
🎀 ribbon
🎁 gift wrapped_present
🎂 birthday birthday_cake
🎃 jack_o_lantern
🎅 father_christmas
🎆 fireworks
🎇 firework_sparkler
🎈 balloon
🎉 tada party_popper
🎊 confetti_ball
🎌 crossed_flags
🎍 pine_decoration
🎎 japanese_dolls
🎏 carp_streamer
🎐 wind_chime
🎒 school_satchel
🎓 graduation_cap
🎖️ military_medal
🎗️ reminder_ribbon
🎙️ studio_microphone
🎚️ level_slider
🎛️ control_knobs
🎞️ film_frames
🎟️ admission_tickets
🎠 carousel_horse
🎡 ferris_wheel
🎢 roller_coaster
🎤 microphone
🎥 movie_camera
🎦 cinema
🎧 headphone
🎨 artist_palette
🎩 top_hat
🎫 ticket
🎬 clapper_board
🎭 performing_arts
🎮 video_game
🎯 direct_hit
🎰 slot_machine
🎱 billiards
🎲 game_die
🎳 bowling
🎵 musical_note
🎶 multiple_musical_notes
🎷 saxophone
🎸 guitar
🎹 musical_keyboard
🎺 trumpet
🎻 violin
🎼 musical_score
🎽 running_shirt_with_sash
🎾 tennis_racquet_and_ball
🎿 ski_and_ski_boot
🏀 basketball_and_hoop
🏁 chequered_flag
🏃 runner
🏄 surfer
🏅 sports_medal
🏆 trophy
🏇 horse_racing
🏈 american_football
🏉 rugby_football
🏊 swimmer
🏋️ weight_lifter
🏌️ golfer
🏍️ racing_motorcycle
🏐 volleyball
🏑 field_hockey_stick_and_ball
🏒 ice_hockey_stick_and_puck
🏓 table_tennis_paddle_and_ball
🏸 badminton_racquet_and_shuttlecock
🏹 bow_and_arrow
🏺 amphora
🏻 emoji_modifier_fitzpatrick_type_1_2
🏼 emoji_modifier_fitzpatrick_type_3
🏽 emoji_modifier_fitzpatrick_type_4
🏾 emoji_modifier_fitzpatrick_type_5
🏿 emoji_modifier_fitzpatrick_type_6
💘 heart_with_arrow
💝 heart_with_ribbon
💟 heart_decoration
💹 chart_with_upwards_trend_and_yen_sign
📈 chart_with_upwards_trend
📉 chart_with_downwards_trend
📊 bar_chart
🔮 crystal_ball
🖲️ trackball
🪀 yo_yo
🪁 kite
🪘 long_drum
🪩 mirror_ball
♥️ black_heart_suit
⚽ soccer_ball
⚾ baseball
⛷️ skier
❣️ heavy_heart_exclamation_mark_ornament
〽️ part_alternation_mark
#Objects
🧢 billed_cap
🧣 scarf
🧤 gloves
🧥 coat
🧦 socks
🧧 red_gift_envelope
🧨 firecracker
🧪 test_tube
🧫 petri_dish
🧬 dna_double_helix
🧭 compass
🧮 abacus
🧯 fire_extinguisher
🧰 toolbox
🧱 brick
🧲 magnet
🧳 luggage
🧴 lotion_bottle
🧷 safety_pin
🧸 teddy_bear
🧹 broom
🧺 basket
🧻 roll_of_paper
🧼 bar_of_soap
🧽 sponge
🧾 receipt
🧿 nazar_amulet
💠 diamond_shape_with_a_dot_inside
💡 bulb idea electric_light_bulb
💢 anger_symbol
💣 bomb
💤 zzz sleeping_symbol
💥 boom collision collision_symbol
💦 splashing_sweat_symbol
💨 dash_symbol
💩 poop hankey pile_of_poo
💪 muscle flexed_biceps
💫 dizzy dizzy_symbol
💬 speech_balloon
💭 thought_balloon
💯 100 hundred_points_symbol
💰 moneybag money_bag
💱 currency_exchange
💲 heavy_dollar_sign
💳 credit_card
💴 banknote_with_yen_sign
💵 banknote_with_dollar_sign
💶 banknote_with_euro_sign
💷 banknote_with_pound_sign
💸 money_with_wings
💺 seat
💼 briefcase
💽 minidisc
💾 floppy_disk
💿 optical_disc
📀 dvd
📁 file_folder
📂 open_file_folder
📃 page_with_curl
📄 page_facing_up
📅 date calendar
📆 calendar tear_off_calendar
📇 card_index
📋 clipboard
📌 pushpin
📍 round_pushpin
📎 paperclip
📏 straight_ruler
📐 triangular_ruler
📑 bookmark_tabs
📒 ledger
📓 notebook
📔 notebook_with_decorative_cover
📕 closed_book
📖 open_book
📗 green_book
📘 blue_book
📙 orange_book
📚 books
📛 name_badge
📜 scroll
📝 memo pencil
📞 telephone_receiver
📟 pager
📠 fax_machine
📡 satellite_antenna
📢 public_address_loudspeaker
📣 mega cheering_megaphone
📤 outbox_tray
📥 inbox_tray
📦 package
📧 e_mail_symbol
📨 incoming_envelope
📩 envelope_with_downwards_arrow_above
📪 closed_mailbox_with_lowered_flag
📫 closed_mailbox_with_raised_flag
📬 open_mailbox_with_raised_flag
📭 open_mailbox_with_lowered_flag
📮 postbox
📯 postal_horn
📰 newspaper
📱 iphone phone mobile_phone
📲 mobile_phone_with_rightwards_arrow_at_left
📳 vibration_mode
📴 mobile_phone_off
📵 no_mobile_phones
📶 antenna_with_bars
📷 camera
📸 camera_with_flash
📹 video_camera
📺 television
📻 radio
📼 videocassette
📽️ film_projector
📿 prayer_beads
🔀 twisted_rightwards_arrows
🔅 low_brightness_symbol
🔆 high_brightness_symbol
🔇 speaker_with_cancellation_stroke
🔈 speaker
🔊 speaker_with_three_sound_waves
🔋 battery
🔌 electric_plug
🔍 left_pointing_magnifying_glass
🔎 right_pointing_magnifying_glass
🔏 lock_with_ink_pen
🔐 closed_lock_with_key
🔑 key
🔒 lock
🔓 open_lock
🔔 bell
🔕 no_bell bell_with_cancellation_stroke
🔖 bookmark
🔗 link_symbol
🔘 radio_button
🔙 back_with_leftwards_arrow_above
🔚 end_with_leftwards_arrow_above
🔛 on_with_exclamation_mark_with_left_right_arrow_above
🔜 soon_with_rightwards_arrow_above
🔝 top_with_upwards_arrow_above
🔞 no_one_under_eighteen_symbol
🔟 keycap_ten
🔠 input_symbol_for_latin_capital_letters
🔡 input_symbol_for_latin_small_letters
🔢 input_symbol_for_numbers
🔣 input_symbol_for_symbols
🔤 input_symbol_for_latin_letters
🔦 electric_torch
🔧 wrench
🔨 hammer
🔩 nut_and_bolt
🔪 hocho
🔫 pistol
🔬 microscope
🔭 telescope
🔰 japanese_symbol_for_beginner
🔱 trident_emblem
🔲 black_square_button
🔳 white_square_button
🔴 red_circle large_red_circle
🔵 large_blue_circle
🔶 large_orange_diamond
🔷 large_blue_diamond
🔸 small_orange_diamond
🔹 small_blue_diamond
🔺 up_pointing_red_triangle
🔻 down_pointing_red_triangle
🔼 up_pointing_small_red_triangle
🔽 down_pointing_small_red_triangle
🕉️ om_symbol
🕊️ dove_of_peace
🕋 kaaba
🕎 menorah_with_nine_branches
🕯️ candle
🕳️ hole
🕵️ sleuth_or_spy
🕶️ dark_sunglasses
🕹️ joystick
🖇️ linked_paperclips
🖊️ lower_left_ballpoint_pen
🖌️ lower_left_paintbrush
🖍️ lower_left_crayon
🖥️ desktop_computer
🖨️ printer
🖱️ three_button_mouse
🖼️ frame_with_picture
🗂️ card_index_dividers
🗃️ card_file_box
🗄️ file_cabinet
🗑️ wastebasket
🗒️ spiral_note_pad
🗓️ spiral_calendar_pad
🗜️ compression
🗝️ old_key
🗞️ rolled_up_newspaper
🗡️ dagger_knife
🗣️ speaking_head_in_silhouette
🗨️ left_speech_bubble
🗯️ right_anger_bubble
🗳️ ballot_box_with_ballot
🩰 ballet_shoes
🩱 one_piece_swimsuit
🩲 briefs
🩳 shorts
🩴 thong_sandal
🩸 drop_of_blood
🩹 adhesive_bandage
🩺 stethoscope
🩻 x_ray
🩼 crutch
🪂 parachute
🪃 boomerang
🪄 magic_wand
🪅 pinata
🪇 maracas
🪈 flute
🪉 harp
🪏 shovel
🪐 ringed_planet
🪑 chair
🪒 razor
🪓 axe
🪔 diya_lamp
🪕 banjo
🪖 military_helmet
🪗 accordion
🪙 coin
🪚 carpentry_saw
🪛 screwdriver
🪜 ladder
🪝 hook
🪞 mirror
🪟 window
🪠 plunger
🪡 sewing_needle
🪢 knot
🪣 bucket
🪤 mouse_trap
🪦 headstone
🪧 placard
🪨 rock
🪪 identification_card
🪫 low_battery
🪬 hamsa
🪮 hair_pick
#Symbols
🤘 metal sign_of_the_horns
🤣 rofl rolling_on_the_floor_laughing
🤱 breast_feeding
🤲 palms_up_together
🤶 mother_christmas
🤷 shrug
🤹 juggling
🥻 sari
🥼 lab_coat
🥽 goggles
🥾 hiking_boot
🥿 flat_shoe
🦯 probing_cane
🦰 emoji_component_red_hair
🦱 emoji_component_curly_hair
🦲 emoji_component_bald
🦳 emoji_component_white_hair
🦸 superhero
🦹 supervillain
🦺 safety_vest
🦼 motorized_wheelchair
🦽 manual_wheelchair
🦾 mechanical_arm
🧑 adult
🧒 child
🧓 older_adult
🧙 mage
🌁 foggy
🌃 night_with_stars
🌅 sunrise
🌆 cityscape_at_dusk
🌌 milky_way
🏳️ waving_white_flag
🏴 waving_black_flag
🏷️ label
👑 crown
👓 eyeglasses
👔 necktie
👕 t_shirt
👖 jeans
👗 dress
👘 kimono
👙 bikini
👛 purse
👜 handbag
👝 pouch
👞 mans_shoe
👟 athletic_shoe
👠 high_heeled_shoe
👢 womans_boots
👣 footprints
👤 bust_in_silhouette
👥 busts_in_silhouette
👮 police_officer
👰 bride_with_veil
👹 japanese_ogre
👺 japanese_goblin
👻 ghost
👽 alien extraterrestrial_alien
👾 alien_monster
👿 imp
💀 skull
💃 dancer
💄 lipstick
💅 nail_polish
💇 haircut
💈 barber_pole
💉 syringe
💊 pill
💌 love_letter
💍 ring
💎 gem_stone
💐 bouquet
💒 wedding
💕 two_hearts
💞 revolving_hearts
🫎 moose
🫏 donkey
🫦 biting_lip
🫧 bubbles
🫵 index_pointing_at_the_viewer
☎️ black_telephone
☑️ ballot_box_with_check
☕ coffee hot_beverage
☝️ point_up white_up_pointing_index
☢️ radioactive_sign
☣️ biohazard_sign
☦️ orthodox_cross
☮️ peace_symbol
☯️ yin_yang
☸️ wheel_of_dharma
♀️ female_sign
♂️ male_sign
♈ aries
♉ taurus
♊ gemini
♋ cancer
♌ leo
♍ virgo
♎ libra
♏ scorpius
♐ sagittarius
♑ capricorn
♒ aquarius
♓ pisces
♠️ black_spade_suit
♣️ black_club_suit
♦️ black_diamond_suit
♻️ black_universal_recycling_symbol
♾️ permanent_paper_sign
♿ wheelchair_symbol
⚒️ hammer_and_pick
⚔️ crossed_swords
⚕️ staff_of_aesculapius
⚖️ scales
⚗️ alembic
⚙️ gear
⚛️ atom_symbol
⚜️ fleur_de_lis
⚠️ warning warning_sign
⚧️ male_with_stroke_and_male_and_female_sign
⚪ medium_white_circle
⚫ medium_black_circle
⚰️ coffin
⚱️ funeral_urn
⛎ ophiuchus
⛏️ pick
⛑️ helmet_with_white_cross
⛓️ chains
⛔ no_entry
⛩️ shinto_shrine
⛳ flag_in_hole
⛴️ ferry
⛸️ ice_skate
✂️ black_scissors
✅ white_check_mark done white_heavy_check_mark
✉️ envelope
✏️ pencil
✒️ black_nib
✔️ heavy_check_mark
✖️ heavy_multiplication_x
✝️ latin_cross
✳️ eight_spoked_asterisk
❇️ sparkle
❌ x cross_mark
❎ negative_squared_cross_mark
❓ question black_question_mark_ornament
❔ white_question_mark_ornament
❕ white_exclamation_mark_ornament
❗ exclamation heavy_exclamation_mark_symbol
➕ heavy_plus_sign
➖ heavy_minus_sign
➗ heavy_division_sign
➡️ black_rightwards_arrow
➰ curly_loop
➿ double_curly_loop
⌨️ keyboard
⏏️ eject_symbol
⏩ black_right_pointing_double_triangle
⏪ black_left_pointing_double_triangle
⏫ black_up_pointing_double_triangle
⏬ black_down_pointing_double_triangle
⏭️ black_right_pointing_double_triangle_with_vertical_bar
⏮️ black_left_pointing_double_triangle_with_vertical_bar
⏯️ black_right_pointing_triangle_with_double_vertical_bar
⏸️ double_vertical_bar
⏹️ black_square_for_stop
⏺️ black_circle_for_record
⬅️ leftwards_black_arrow
⬆️ upwards_black_arrow
⬇️ downwards_black_arrow
⬛ black_large_square
⬜ white_large_square
⭕ heavy_large_circle
↔️ left_right_arrow
↕️ up_down_arrow
↖️ north_west_arrow
↗️ north_east_arrow
↘️ south_east_arrow
↙️ south_west_arrow
↩️ leftwards_arrow_with_hook
↪️ rightwards_arrow_with_hook
〰️ wavy_dash
㊗️ circled_ideograph_congratulation
㊙️ circled_ideograph_secret
©️ copyright_sign
®️ registered_sign
‼️ double_exclamation_mark
⁉️ exclamation_question_mark
™️ trade_mark_sign
ℹ️ information_source
Ⓜ️ circled_latin_capital_letter_m
▪️ black_small_square
▫️ white_small_square
▶️ black_right_pointing_triangle
◀️ black_left_pointing_triangle
◻️ white_medium_square
◼️ black_medium_square
◽ white_medium_small_square
◾ black_medium_small_square
🅰️ negative_squared_latin_capital_letter_a
🅱️ negative_squared_latin_capital_letter_b
🅾️ negative_squared_latin_capital_letter_o
🅿️ negative_squared_latin_capital_letter_p
🆎 negative_squared_ab
🆑 squared_cl
🆒 squared_cool
🆓 squared_free
🆔 squared_id
🆕 new squared_new
🆖 squared_ng
🆗 ok squared_ok
🆘 squared_sos
🆙 squared_up_with_exclamation_mark
🆚 squared_vs
🈁 squared_katakana_koko
🈂️ squared_katakana_sa
🈚 squared_cjk_unified_ideograph_7121
🈯 squared_cjk_unified_ideograph_6307
🈲 squared_cjk_unified_ideograph_7981
🈳 squared_cjk_unified_ideograph_7a7a
🈴 squared_cjk_unified_ideograph_5408
🈵 squared_cjk_unified_ideograph_6e80
🈶 squared_cjk_unified_ideograph_6709
🈷️ squared_cjk_unified_ideograph_6708
🈸 squared_cjk_unified_ideograph_7533
🈹 squared_cjk_unified_ideograph_5272
🈺 squared_cjk_unified_ideograph_55b6
🉐 circled_ideograph_advantage
🉑 circled_ideograph_accept
`;

export interface EmojiEntry {
  emoji: string;
  /** The shortcode shown (without colons). */
  name: string;
  /** Every shortcode it answers to, the shown one first. */
  names: string[];
  group: string;
  /** Has a hand-kept alias: a common one, ranked first in search. */
  common: boolean;
}

export interface EmojiGroup { name: string; emoji: EmojiEntry[] }

let parsed: { groups: EmojiGroup[]; all: EmojiEntry[]; byName: Map<string, EmojiEntry> } | null = null;

function load() {
  if (parsed) return parsed;
  const groups: EmojiGroup[] = [];
  const all: EmojiEntry[] = [];
  const byName = new Map<string, EmojiEntry>();
  let group: EmojiGroup | null = null;
  for (const line of RAW.split('\n')) {
    if (!line) continue;
    if (line.startsWith('#')) { group = { name: line.slice(1), emoji: [] }; groups.push(group); continue; }
    const [emoji, ...names] = line.split(' ');
    if (!group || !names.length) continue;
    // A generated Unicode name is the last; anything before it is a hand-kept alias.
    const entry: EmojiEntry = { emoji, name: names[0], names, group: group.name, common: names.length > 1 };
    group.emoji.push(entry);
    all.push(entry);
    for (const n of names) if (!byName.has(n)) byName.set(n, entry);
  }
  parsed = { groups, all, byName };
  return parsed;
}

/** The groups in picker order (Smileys, People, … Symbols). */
export function emojiGroups(): EmojiGroup[] { return load().groups; }

/** The emoji a shortcode names (`thumbsup`, `+1`, `tada`), if any. */
export function emojiByName(name: string): EmojiEntry | undefined {
  return load().byName.get(name.toLowerCase().replace(/^:|:$/g, ''));
}

/** The entry for an emoji character, if it is in the set. */
export function emojiEntry(emoji: string): EmojiEntry | undefined {
  return load().all.find((e) => e.emoji === emoji);
}

/**
 * Emoji whose shortcodes match a query, best first: an exact name, then a
 * name that starts with it, then a word inside a name that does (`face` in
 * `smiling_face`), then anywhere. Common emoji rank first within each tier.
 */
export function searchEmoji(query: string, limit = 48): EmojiEntry[] {
  const q = query.trim().toLowerCase().replace(/^:|:$/g, '').replace(/\s+/g, '_');
  if (!q) return [];
  const scored: { e: EmojiEntry; s: number; i: number }[] = [];
  load().all.forEach((e, i) => {
    let s = 9;
    for (const n of e.names) {
      if (n === q) { s = 0; break; }
      if (n.startsWith(q)) s = Math.min(s, 1);
      else if (n.includes(`_${q}`)) s = Math.min(s, 2);
      else if (q.length >= 3 && n.includes(q)) s = Math.min(s, 3);
    }
    if (s < 9) scored.push({ e, s: s * 2 + (e.common ? 0 : 1), i });
  });
  scored.sort((a, b) => a.s - b.s || a.i - b.i);
  return scored.slice(0, limit).map((x) => x.e);
}

const RECENT_KEY = 'strata.emoji.recent';
const RECENT_MAX = 24;

/** Your recently used emoji, newest first (this browser only; empty when storage is blocked). */
export function recentEmoji(): string[] {
  try {
    const raw = globalThis.localStorage?.getItem(RECENT_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string').slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}

/** Puts an emoji at the front of your recents. */
export function rememberEmoji(emoji: string): void {
  try {
    const next = [emoji, ...recentEmoji().filter((e) => e !== emoji)].slice(0, RECENT_MAX);
    globalThis.localStorage?.setItem(RECENT_KEY, JSON.stringify(next));
  } catch { /* storage blocked: recents stay as they were */ }
}
