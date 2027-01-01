"""Points read off the photographs by eye, on 800 px wide cuts of them. Each view: how much the points of the face detector count, how much these here, which way he looks (radians, guessed), and whether it is seen from in front."""
VIEWS = {
 'smile': (.35, .8, 0., True), 'ear': (.35, .7, -.5, True), 'quarter': (.35, .7, -.35, True), 'tokyo': (.25, 0, -.2, True), 'tilted': (.3, 0, -.2, True), 'leather': (.3, 0, -.3, True), 'close': (.2, 0, -.3, True), 'goatee': (.3, .6, .6, True),
 'main': (0, 1., 1.35, False)}  # the Zurich profile of 1977 makes too much of a face to be fitted; it is only looked at
# and where his face is at rest (times harder to move)
STILL = {'main': 3., 'tokyo': 1.5, 'leather': 1.5}
# below this height (cm on the plain head) a hand or a beard hides him
HIDDEN = {'tokyo': -4.6, 'tilted': -4.6, 'leather': -5.5, 'close': -3.6, 'goatee': -4.8}
# how far he is turned where the marks alone do not tell (degrees), from eye, wing of the nose and ear
TURN = {'main': 74}
m = lambda x, y, *w: ((x - 480) * 800 / 580, (y - 320) * 800 / 580, *w)
z = lambda x, y, *w: ((x - 650) * 2.5, (y - 190) * 2.5, *w)
SIL = {
 'smile': [[(240, 400), (243, 450), (250, 500), (268, 545), (295, 590), (325, 625), (360, 648), (400, 655)], [(562, 400), (561, 450), (553, 500), (535, 550), (510, 595), (480, 625)]],
 'ear': [[(258, 300), (268, 350), (278, 390), (285, 440), (300, 490), (320, 535), (345, 575), (370, 605), (400, 625), (440, 637), (480, 635), (520, 620)]],
 'quarter': [[(243, 330), (252, 390), (265, 450), (275, 500), (290, 545), (315, 590), (335, 618), (360, 638), (400, 649), (440, 647), (480, 631), (520, 601)]],
 'goatee': [[(480, 370), (493, 417), (501, 470), (500, 523), (490, 577), (481, 630)]],
 'main': [[m(958, 626), m(966, 650), m(970, 678), m(965, 698)], [m(855, 380), m(880, 410), m(894, 440), m(899, 468), m(907, 490), m(919, 506)], [m(919, 506), m(945, 519), m(970, 540), m(995, 560), m(1008, 577), m(1012, 592), m(1000, 602)], [m(975, 712), m(984, 735), m(982, 755), m(970, 769), m(959, 782)], [m(959, 790), m(966, 815), m(967, 840), m(960, 860), m(944, 873)], [m(920, 879), m(880, 887), m(830, 897), m(790, 907)]],
 'zurich': [[z(905, 215), z(916, 240), z(923, 262), z(924, 290), z(923, 315)], [z(912, 335), z(920, 355), z(925, 378), z(924, 390), z(917, 397)], [z(868, 462), z(861, 475), z(858, 489), z(848, 498)], [z(830, 500), z(805, 500)]]}
PTS = {
 'smile': dict(alaR=(357, 462), alaL=(443, 462), gn=(400, 655, .6), lobeR=(232, 510), lobeL=(571, 515)),
 'ear': dict(alaL=(447, 457), alaR=(352, 472), lobeL=(625, 452), earBackL=(662, 400, .5), gn=(440, 637, .5)),
 'quarter': dict(alaR=(357, 458), alaL=(442, 448), lobeL=(607, 478), earBackL=(630, 425, .5), gn=(415, 650, .5)),
 'goatee': dict(lobeR=(155, 560), tip=(463, 440, .7), alaR=(372, 452)),
 'main': dict(tip=m(1012, 587), subn=m(952, 616, .7), alaR=m(908, 604), lbot=m(977, 752, .6), lobeR=m(622, 738, .8), earBackR=m(532, 683, .3), gonR=m(690, 845, .5), eyeoR=m(795, 515, .6)),
 'zurich': dict(tip=z(925, 384), subn=z(890, 390, .6), alaR=z(870, 372), lobeR=z(712, 350), earBackR=z(677, 308), gonR=z(745, 440, .3), eyeoR=z(838, 306, .6))}
