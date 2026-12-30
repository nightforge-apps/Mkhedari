// Middlegame lessons, played on the board like the endgame ones. Every line was checked with Stockfish.
const lesson = (id, name, white, fen, moves, description, notes, summary) =>
  ({ id, name, white, fen, moves: moves.split(' '), description, notes, summary, category: 'Middlegame' })

export const middlegames = [
  lesson('four-move-mate', 'Stop the four-move checkmate', false, 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3',
    'g6 Qf3 Nf6 Ne2 Bg7 d3 O-O', 'White’s queen and bishop both aim at f7. Meet the threat and develop at the same time.', {
      0: 'White threatens Qxf7#. Attack the queen with a pawn that also closes her path to f7.',
      2: 'White aims at f7 again, now down the f-file. Block the file with a knight.',
      4: 'The threat is gone. Develop your bishop to the long diagonal.',
      6: 'Castle. Your king is safe, and the early queen attack has won nothing.'
    }, 'An early queen attack fails when you answer the threat and develop at the same time.'),
  lesson('finish-development', 'Finish your development', true, 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 1 5',
    'O-O d6 h3 O-O Nc3 h6 Be3 Bb6 Qd2', 'Get every piece off the back rank before you attack.', {
      0: 'Put your king to safety first.',
      2: 'Keep Black’s bishop out of g4, where it would pin your knight on f3.',
      4: 'Bring out your last knight, toward the center.',
      6: 'Develop your last bishop and challenge the one on c5.',
      8: 'Move the queen off the back rank, so your rooks protect each other.'
    }, 'The king is castled, all four minor pieces are out and the rooks are connected. Now you can look for a plan.'),
  lesson('pinned-piece', 'Attack the pinned piece', true, 'r1bqk2r/ppp2ppp/3b4/3p4/4n3/1BP2N2/PP1P1PPP/R1BQR1K1 w kq - 0 1',
    'd3 O-O dxe4 dxe4 Rxe4', 'A pinned piece cannot run away. Attack it again, with a pawn if you can.', {
      0: 'Your rook pins the knight on e4 to the king. Attack it with your least valuable piece.',
      2: 'Black castled out of the pin, but the knight is still attacked. Take it.',
      4: 'Take the pawn as well. You are a whole piece ahead.'
    }, 'First pin, then attack again. A pawn is the best attacker because it costs the least.'),
  lesson('trade-ahead', 'Trade when you are ahead', true, 'r4rk1/ppp2ppp/3q4/8/8/2NQ4/PPP2PPP/R4RK1 w - - 0 1',
    'Qxd6 cxd6 Rad1 Rfd8 Rd3 Rd7 Rfd1 Rad8 Nb5', 'You have an extra knight. Take other pieces off the board to make it count.', {
      0: 'The fewer pieces are left, the more your extra knight matters. Trade queens.',
      2: 'The trade left Black with a weak pawn on d6. Aim a rook at it.',
      4: 'Make room to double your rooks on the d-file.',
      6: 'Bring the second rook behind the first.',
      8: 'Black defends d6 twice. Attack it a third time with your extra piece.'
    }, 'You have three attackers against two defenders. With few pieces left, the extra one decides.'),
  lesson('open-file', 'Take the open file', true, 'rn3rk1/pp3ppp/4p3/8/8/4PN2/PP3PPP/R4RK1 w - - 0 1',
    'Rfd1 Nc6 Rd7 Rab8 Rad1', 'Rooks need open files. Get there first, then go to the seventh rank.', {
      0: 'There are no pawns on the d-file. Put a rook on it before Black does.',
      2: 'Go down the file to the seventh rank, where the rook attacks pawns.',
      4: 'Support the rook with the other one. Now the file is yours.'
    }, 'A rook on the seventh rank attacks pawns and keeps the enemy rooks busy defending them.'),
  lesson('legal-mate', 'Break a loose pin', true, 'rn1qkbnr/ppp2pp1/3p3p/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 5',
    'Nxe5 Bxd1 Bxf7+ Ke7 Nd5#', 'Black pins your knight to the queen but has developed only one piece. Show that the pin does not hold.', {
      0: 'The pin is against your queen, not your king, so the knight may move. Take the pawn on e5.',
      2: 'Black took the queen. Check with the bishop on f7.',
      4: 'The king has no way back. Deliver mate with your other knight.'
    }, 'This is Légal’s mate. If Black takes the knight instead of the queen, Qxg4 leaves you a pawn ahead.'),
  lesson('greek-gift', 'The bishop sacrifice on h7', true, 'rnbq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 3 7',
    'Bxh7+ Kxh7 Ng5+ Kg8 Qh5 Re8 Qxf7+ Kh8 Qh5+ Kg8 Qh7+ Kf8 Qh8+ Ke7 Qxg7#', 'No knight guards h7 and your pieces are ready. Play the classic attack on the castled king.', {
      0: 'Your e5 pawn keeps Black’s knight away from f6, so h7 is weak. Sacrifice the bishop.',
      2: 'Bring the knight in with check.',
      4: 'Bring the queen. The threat is Qh7#.',
      6: 'Black made room for the king. Take on f7 with check.',
      8: 'Go back to h5 with check, so you can come in on h7.',
      10: 'Check on h7 and drive the king out.',
      12: 'Check on the back rank.',
      14: 'Take on g7. The king has no square left.'
    }, 'The attack needs a bishop aimed at h7, a knight that reaches g5 and a queen that reaches h5. Giving up the queen with ...Qxg5 would last longer, but it also loses.'),
  lesson('knight-outpost', 'Build a knight outpost', true, 'r1bq1rk1/pp2bppp/2np1n2/4p1B1/4P3/1BN2N2/PPP2PPP/R2Q1RK1 w - - 0 1',
    'Bxf6 Bxf6 Nd5 Be6 c3 Rc8 Qd3', 'No black pawn can attack d5. Make that square a home for your knight.', {
      0: 'Black’s knight on f6 guards d5. Trade it off.',
      2: 'Settle on d5. No pawn can chase the knight away.',
      4: 'Take b4 and d4 away from Black’s knight.',
      6: 'Connect your rooks and protect d5 once more.'
    }, 'A knight that cannot be chased away works all game. Keep it there and build your play around it.'),
  lesson('isolated-pawn', 'Push the isolated pawn', true, 'r1bq1rk1/pp2bppp/2n1pn2/8/3P4/2NB1N2/PP3PPP/R1BQR1K1 w - - 0 1',
    'a3 b6 Bc2 Bb7 Qd3 Rc8 d5 exd5 Bg5 g6 Rxe7', 'Your d4 pawn has no neighbors. Use the space it gives you, then push it at the right moment.', {
      0: 'Stop ...Nb4, which would attack your bishop on d3.',
      2: 'Make room for the queen in front of the bishop.',
      4: 'Queen and bishop now aim at h7.',
      6: 'Black’s pieces are not ready. Push the pawn and open the e-file.',
      8: 'Attack the knight that guards h7.',
      10: 'The bishop on e7 protects f6. Take it with the rook.'
    }, 'After ...Qxe7, Nxd5 hits the queen and the pinned knight. An isolated pawn is weak in an endgame but dangerous in the middlegame.'),
  lesson('bad-bishop', 'Good knight against bad bishop', true, 'r4rk1/pp1b1ppp/4p3/3pP3/8/2P2N2/PP3PPP/R4RK1 w - - 0 1',
    'Nd4 Rac8 f4 a6 Kf2 Rfe8 Ke3', 'Black’s center pawns stand on the same color as the bishop. Play on the other color.', {
      0: 'Block the d5 pawn with your knight. No pawn can attack it there.',
      2: 'Protect e5 and gain space on the kingside.',
      4: 'The queens are off, so use your king. Bring it toward the center.',
      6: 'Step up behind the knight.'
    }, 'Put your pieces on the color the bishop cannot reach, keep the center blocked and improve step by step.'),
  lesson('minority-attack', 'The minority attack', true, 'r1bqrnk1/pp2bppp/2p2n2/3p2B1/3P4/2NBPN2/PPQ2PPP/R4RK1 w - - 8 11',
    'Rab1 a5 a3 Ne4 Bxe7 Qxe7 b4 axb4 axb4 Bf5 b5', 'Attack three queenside pawns with two, and leave Black with a weak one.', {
      0: 'Put the rook behind the pawn that will lead the attack.',
      2: 'Black stopped b4. Prepare it again.',
      4: 'Trade the bishops and keep Black’s knight busy in the center.',
      6: 'Now advance the b-pawn.',
      8: 'Recapture. The b-pawn is ready to go on.',
      10: 'Attack c6. A weak pawn will stay behind whatever Black does.'
    }, 'If Black takes on b5, the d5 pawn becomes weak. If you take on c6, that pawn is weak. Then bring your rooks and attack it.'),
  lesson('pawn-storm', 'Storm the castled king', true, '2rq1rk1/pp1bppbp/3p1np1/4n3/3NP3/1BN1BP2/PPPQ2PP/2KR3R w - - 9 12',
    'h4 Nc4 Bxc4 Rxc4 h5 Nxh5 g4 Nf6 Nde2 Qa5 Bh6 Bxh6 Qxh6 Rfc8 Rd3', 'The kings are on opposite sides, so speed matters more than pawns. Open the h-file.', {
      0: 'Start with the pawn in front of your rook on h1.',
      2: 'The knight attacks your queen and bishop. Take it.',
      4: 'Offer the pawn to open the h-file.',
      6: 'Chase the knight away from h5.',
      8: 'Protect the knight on c3, where Black wants to break through.',
      10: 'Trade the bishop that guards Black’s king.',
      12: 'The queen joins the rook. They attack h7 together.',
      14: 'Defend c3 along the third rank before you go on with the attack.'
    }, 'You gave one pawn for an open file and traded Black’s best defender. When kings castle on opposite sides, count moves, not pawns.'),
  lesson('exchange-sacrifice', 'Sacrifice the exchange', false, '3q1rk1/pp1bppbp/3p1npB/8/2rNP1P1/2N2P2/PPPQ4/2KR3R b - - 2 16',
    'Nxe4 Qe3 Rxc3 bxc3 Nf6 Bxg7 Kxg7 Rh2 Qa5', 'White is attacking down the h-file. Give a rook for a knight and break up the pawns around White’s king.', {
      0: 'Strike in the center first. Your knight attacks the queen.',
      2: 'Take the knight on c3, although the rook is worth more.',
      4: 'Bring the knight back to guard h7.',
      6: 'Recapture. The knight on f6 still covers h7.',
      8: 'Now it is your turn. Aim the queen at a2 and c3.'
    }, 'You have two pawns for the exchange, and White’s queenside pawns are broken. The position is balanced and White’s attack is over.'),
  lesson('passed-pawn', 'Clear the way for a passed pawn', true, '8/p3q1kp/1p2Pnp1/3pQ3/2pP4/1nP3N1/1B4PP/6K1 w - - 5 30',
    'Ba3 Qxa3 Nh5+ gxh5 Qg5+ Kf8 Qxf6+ Kg8 e7', 'Botvinnik against Capablanca, 1938. Give up two pieces so that one pawn can run.', {
      0: 'The queen on e7 blocks your pawn. Lure it away with the bishop.',
      2: 'Open up the king with a knight sacrifice.',
      4: 'Come in with check.',
      6: 'Take the knight with check. Your queen now protects the pawn.',
      8: 'Push. Black cannot stop the pawn.'
    }, 'Black has a few checks left, but White’s king escapes and the pawn promotes. Look for the piece that blocks your passed pawn and ask how to remove it.')
]
