export const sample = {
  id: 'sample-scholar', color: 'b', opponent: 'Study example', outcome: 'Loss',
  timeClass: 'sample', opening: { eco: 'C20', name: 'Wayward Queen Attack' },
  pgn: '[Event "Study example"]\n[White "Sample opponent"]\n[Black "You"]\n[Result "1-0"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0'
}

export const lessons = [
  {
    id: 'italian', name: 'Italian Game', eco: 'C50', white: true, accent: 'lavender',
    description: 'Develop with tempo, pressure f7, and get your king out of the center.',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6', 'O-O'],
    notes: { 0: 'Claim the center and open a path for your bishop.', 2: 'Develop a knight while attacking e5.',
      4: 'Aim the bishop at f7, which starts out defended only by Black’s king.',
      6: 'Prepare a later d4 break and give the bishop a retreat on c2.',
      8: 'Support e4 after Black develops a knight to f6.', 10: 'Move your king to safety and get your rook involved.' }
  },
  {
    id: 'queens-gambit', name: 'Queen’s Gambit', eco: 'D30', white: true, accent: 'gold',
    description: 'Challenge Black’s d5 pawn and build pressure in the center.',
    moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7', 'e3'],
    notes: { 0: 'Use a central pawn to claim space.', 2: 'Attack d5 with a pawn from the side.',
      4: 'Develop a knight and add pressure to d5.', 6: 'Develop your bishop and pin the knight to Black’s queen.',
      8: 'Support d4 and open a path for the other bishop.' }
  },
  {
    id: 'london', name: 'London System', eco: 'D02', white: true, accent: 'mint',
    description: 'Bring your dark-squared bishop outside the pawn chain before playing e3.',
    moves: ['d4', 'd5', 'Nf3', 'Nf6', 'Bf4', 'e6', 'e3', 'c5', 'c3'],
    notes: { 0: 'Claim central space with the d-pawn.', 2: 'Develop a knight toward the center.',
      4: 'Place your bishop outside the pawn chain before closing it with e3.',
      6: 'Support d4 and free the other bishop.', 8: 'Reinforce d4 after Black targets it with c5.' }
  },
  {
    id: 'caro', name: 'Caro-Kann Defense', eco: 'B10', white: false, accent: 'mint',
    description: 'Build a sturdy center and develop your light-squared bishop early.',
    moves: ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Bf5'],
    notes: { 1: 'Prepare d5 with the c-pawn.', 3: 'Challenge White’s e4 pawn.',
      5: 'Exchange on e4 to remove White’s broad pawn center.',
      7: 'Develop your bishop outside the pawn chain and attack the knight on e4.' }
  },
  {
    id: 'sicilian', name: 'Sicilian Defense', eco: 'B20', white: false, accent: 'lavender',
    description: 'Use your c-pawn to challenge White’s center and open the c-file.',
    moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'],
    notes: { 1: 'Fight for d4 with a pawn from the side.', 3: 'Control e5 and prepare to develop a knight to f6.',
      5: 'Trade a flank pawn for White’s central pawn and open your c-file.',
      7: 'Develop with an attack on e4.', 9: 'In the Najdorf line, keep White’s pieces off b5 and prepare queenside expansion.' }
  },
  {
    id: 'french', name: 'French Defense', eco: 'C00', white: false, accent: 'gold',
    description: 'Challenge e4, then use a timely c5 break against the pawn chain.',
    moves: ['e4', 'e6', 'd4', 'd5', 'e5', 'c5', 'c3', 'Nc6'],
    notes: { 1: 'Prepare d5 while keeping the option to recapture with your e-pawn.',
      3: 'Challenge White’s e4 pawn.', 5: 'Attack d4, the point where White’s central pawn chain can be undermined.',
      7: 'Develop a knight and add a second attacker to d4.' }
  },
  {
    id: 'ruy-lopez', name: 'Ruy Lopez', eco: 'C84', white: true, accent: 'gold',
    description: 'Pressure the knight that defends e5, castle early, and build a big center with c3 and d4.',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7', 'Re1', 'b5', 'Bb3', 'd6', 'c3', 'O-O', 'h3'],
    notes: { 0: 'Take the center and free your bishop and queen.', 2: 'Develop with an attack on e5.',
      4: 'Pressure the knight that defends e5. The real threat on e5 comes once your own e4 pawn is safe.',
      6: 'Keep the bishop on the a4–e8 diagonal instead of trading it for the knight.',
      8: 'Castle first. If Black takes on e4, the e-file opens toward their own king.',
      10: 'Protect e4 with the rook, so taking on e5 becomes a real threat.',
      12: 'Retreat to a strong diagonal aimed at f7.', 14: 'Prepare d4 and give the bishop a retreat square on c2.',
      16: 'Stop Bg4, so your knight on f3 keeps supporting d4.' }
  },
  {
    id: 'scotch', name: 'Scotch Game', eco: 'C45', white: true, accent: 'mint',
    description: 'Open the center at once with d4 and play against Black’s doubled pawns.',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4', 'Nxd4', 'Nf6', 'Nxc6', 'bxc6', 'e5', 'Qe7', 'Qe2', 'Nd5', 'c4'],
    notes: { 0: 'Claim the center.', 2: 'Develop with an attack on e5.', 4: 'Strike in the center immediately.',
      6: 'Recapture with a centralized knight.', 8: 'Trade knights to give Black doubled c-pawns.',
      10: 'Gain space and chase the knight from f6.', 12: 'Defend e5 and meet the pin on the e-file.',
      14: 'Kick the knight from its central post.' }
  },
  {
    id: 'english', name: 'English Opening', eco: 'A20', white: true, accent: 'lavender',
    description: 'Fight for d5 from the side and fianchetto your bishop on the long diagonal.',
    moves: ['c4', 'e5', 'Nc3', 'Nf6', 'g3', 'd5', 'cxd5', 'Nxd5', 'Bg2', 'Nb6', 'Nf3', 'Nc6', 'O-O'],
    notes: { 0: 'Control d5 with a flank pawn.', 2: 'Add a second piece aimed at d5.', 4: 'Prepare to put the bishop on g2.',
      6: 'Trade a wing pawn for Black’s center pawn.', 8: 'The bishop now hits the knight and the long diagonal.',
      10: 'Develop and pressure e5.', 12: 'Castle, then prepare d3 and a queenside pawn push.' }
  },
  {
    id: 'scandinavian', name: 'Scandinavian Defense', eco: 'B01', white: false, accent: 'gold',
    description: 'Challenge e4 on move one and develop quickly around your active queen.',
    moves: ['e4', 'd5', 'exd5', 'Qxd5', 'Nc3', 'Qa5', 'd4', 'Nf6', 'Nf3', 'c6', 'Bc4', 'Bf5', 'Bd2', 'e6'],
    notes: { 1: 'Hit e4 straight away.', 3: 'Recapture with the queen.', 5: 'Retreat to a5, where the queen pins the knight on c3.',
      7: 'Develop the knight to its natural square.', 9: 'Give the queen a retreat on c7 and control d5 and b5.',
      11: 'Develop the bishop before closing it in with e6.', 13: 'A solid structure, and your light-squared bishop is already outside the pawn chain.' }
  },
  {
    id: 'kings-indian', name: 'King’s Indian Defense', eco: 'E92', white: false, accent: 'lavender',
    description: 'Let White build a center, castle quickly, then strike back with e5.',
    moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6', 'Nf3', 'O-O', 'Be2', 'e5', 'O-O', 'Nc6', 'd5', 'Ne7'],
    notes: { 1: 'Develop and stop e4 for now.', 3: 'Prepare to fianchetto your bishop.', 5: 'The bishop aims at the center along the long diagonal.',
      7: 'Control e5 for a later pawn break.', 9: 'Castle before opening the center.', 11: 'The key break: challenge d4 right away.',
      13: 'Add pressure to d4.', 15: 'Reroute the knight toward the kingside and prepare f5.' }
  },
  {
    id: 'slav', name: 'Slav Defense', eco: 'D15', white: false, accent: 'mint',
    description: 'Defend d5 with the c-pawn, so your light-squared bishop stays free.',
    moves: ['d4', 'd5', 'c4', 'c6', 'Nf3', 'Nf6', 'Nc3', 'dxc4', 'a4', 'Bf5', 'e3', 'e6', 'Bxc4', 'Bb4', 'O-O', 'O-O'],
    notes: { 1: 'Claim the center.', 3: 'Support d5 without blocking your bishop.', 5: 'Develop with pressure on e4.',
      7: 'Take the c4 pawn. White must spend time to win it back.', 9: 'Develop the bishop outside the pawn chain first.',
      11: 'Now close the chain and open the other bishop.', 13: 'Pin the knight and fight for e4.', 15: 'Castle into safety.' }
  },
  {
    id: 'catalan', name: 'Catalan Opening', eco: 'E05', white: true, accent: 'lavender',
    description: 'Combine the Queen’s Gambit with a bishop on g2 and press on the long diagonal.',
    moves: ['d4', 'Nf6', 'c4', 'e6', 'g3', 'd5', 'Bg2', 'Be7', 'Nf3', 'O-O', 'O-O', 'dxc4', 'Qc2', 'a6', 'Qxc4', 'b5', 'Qc2', 'Bb7', 'Bd2'],
    notes: { 0: 'Claim the center with the d-pawn.', 2: 'Gain more space in the center.', 4: 'Prepare to put the bishop on g2.',
      6: 'The bishop puts pressure on d5 and looks toward b7.', 8: 'Develop the knight and control e5.', 10: 'Castle. You can win the c4 pawn back later.',
      12: 'Attack the pawn on c4 and keep control of e4.', 14: 'Take the pawn back.', 16: 'Retreat to c2 and keep an eye on c7.',
      18: 'Prepare Ba5, which adds pressure on c7.' }
  },
  {
    id: 'nimzo-indian', name: 'Nimzo-Indian Defense', eco: 'E59', white: false, accent: 'mint',
    description: 'Pin the knight on c3, give White doubled pawns and attack the center with c5.',
    moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4', 'e3', 'O-O', 'Bd3', 'd5', 'Nf3', 'c5', 'O-O', 'Nc6', 'a3', 'Bxc3', 'bxc3', 'dxc4', 'Bxc4', 'Qc7'],
    notes: { 1: 'Develop and stop e4 for now.', 3: 'Open the diagonal for your bishop.', 5: 'Pin the knight that supports e4.',
      7: 'Castle before the center opens.', 9: 'Take your share of the center.', 11: 'Attack d4 from the side.', 13: 'Develop and add pressure to d4.',
      15: 'Give the bishop for the knight and double White’s c-pawns.', 17: 'Take on c4, so White’s bishop has to move a second time.',
      19: 'Prepare the e5 break and keep an eye on the c-file.' }
  },
  {
    id: 'grunfeld', name: 'Grünfeld Defense', eco: 'D85', white: false, accent: 'gold',
    description: 'Let White build a big center, then attack it with your pieces and the c-pawn.',
    moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'd5', 'cxd5', 'Nxd5', 'e4', 'Nxc3', 'bxc3', 'Bg7', 'Nf3', 'c5', 'Rb1', 'O-O', 'Be2', 'cxd4', 'cxd4', 'Qa5+'],
    notes: { 1: 'Develop and stop e4 for now.', 3: 'Prepare to fianchetto your bishop.', 5: 'Challenge the center at once.',
      7: 'Recapture and invite White to take the center.', 9: 'Trade knights before yours is chased away.', 11: 'Aim the bishop at d4.',
      13: 'Attack the center from the side.', 15: 'Castle before the center opens.', 17: 'Trade on d4 and leave White a pawn to defend.',
      19: 'Give check and look at the pawn on a2.' }
  }
]

export const topics = {
  'Mate threats': 'Before you move, look for the opponent’s forcing checks and likely mating squares.',
  'Missed mate': 'On your turn, scan checks before you settle on a capture or a quiet move.',
  'Material loss': 'After choosing a candidate, ask what your opponent can capture and what you can take back.',
  'Opening decisions': 'Review the first turning point and find the move that addresses your opponent’s threat.',
  'Endgame decisions': 'Replay the turning point and compare king activity, pawn breaks, and promotion threats.',
  'Critical decisions': 'Compare your candidate with the opponent’s strongest reply before moving.'
}

export const endgames = [
  {
    id: 'rook-mate', name: 'Mate with a rook', white: true, accent: 'lavender', category: 'Basic checkmate',
    fen: '2k5/8/2K5/8/8/8/8/7R w - - 0 1', moves: ['Rh8#'],
    description: 'Use your king to cover the escape squares while the rook attacks along the back rank.',
    notes: { 0: 'Your king already covers b7, c7, and d7. How can the rook take away the eighth rank with check?' },
    summary: 'Rh8# covers the back rank. The king on c6 stops Black from escaping to b7, c7, or d7.'
  },
  {
    id: 'queen-mate', name: 'Mate with a queen', white: true, accent: 'mint', category: 'Basic checkmate',
    fen: 'k7/8/1QK5/8/8/8/8/8 w - - 0 1', moves: ['Qb7#'],
    description: 'Finish a queen ending by bringing the queen up to the opposing king with support.',
    notes: { 0: 'Give check on a square your king defends. Look for a queen move that covers a7 and b8 at once.' },
    summary: 'Qb7# checks the king and takes away both escape squares. Your king protects the queen from capture.'
  },
  {
    id: 'underpromotion', name: 'Avoid a promotion stalemate', white: true, accent: 'gold', category: 'Pawn endgames',
    fen: '8/k1P5/2K5/8/8/8/8/8 w - - 0 1', moves: ['c8=R'],
    description: 'Choose a promotion that keeps a winning position.',
    notes: { 0: 'After promotion, Black needs a legal move. Which piece leaves the king an escape square and has enough material to mate?' },
    summary: 'A queen covers a6 and leaves Black with no legal move. A rook allows Ka6 and still has enough material to checkmate.'
  },
  {
    id: 'ladder-mate', name: 'Ladder mate with two rooks', white: true, accent: 'gold', category: 'Basic checkmate',
    fen: '8/8/8/8/3k4/7R/8/6RK w - - 0 1', moves: ['Rg4+', 'Ke5', 'Rh5+', 'Kf6', 'Ra4', 'Ke6', 'Ra6+', 'Kd7', 'Rh7+', 'Kc8', 'Ra8#'],
    description: 'Two rooks take turns cutting off ranks until the king reaches the edge.',
    notes: { 0: 'The rook on h3 already guards the third rank. Check along the fourth rank with the other rook.',
      2: 'Now check on the fifth rank. The g-rook keeps the king off the fourth.',
      4: 'The king is getting close to your g-rook. Move it far away along the rank first.',
      6: 'Check on the sixth rank. The h-rook guards the fifth.', 8: 'Check on the seventh rank and drive the king to the edge.',
      10: 'Deliver mate on the back rank. Your h-rook covers the seventh.' },
    summary: 'The ladder: one rook guards a rank while the other checks on the next one. Move a rook away whenever the king gets close.'
  },
  {
    id: 'square-rule', name: 'Catch the pawn with the square', white: true, accent: 'mint', category: 'Pawn endgames',
    fen: '7k/8/8/p7/5K2/8/8/8 w - - 0 1', moves: ['Ke4', 'a4', 'Kd3', 'a3', 'Kc2', 'a2', 'Kb2', 'a1=Q+', 'Kxa1'],
    description: 'Picture the square from the pawn to its promotion rank. If your king can step inside, it catches the pawn.',
    notes: { 0: 'The pawn on a5 needs four moves to promote. Its square runs from a5 to e1. Step into it.',
      2: 'Head diagonally toward the promotion square.', 4: 'Diagonal moves gain ground toward both a1 and the pawn.',
      6: 'Stand next to the promotion square.', 8: 'Take the new queen.' },
    summary: 'Diagonal king moves cover two directions at once. Once your king is inside the square, the pawn cannot outrun it.'
  },
  {
    id: 'opposition', name: 'Escort the pawn home', white: true, accent: 'lavender', category: 'Pawn endgames',
    fen: '4k3/8/4K3/4P3/8/8/8/8 b - - 0 1', moves: ['Kf8', 'Kd7', 'Kf7', 'e6+', 'Kf8', 'e7+', 'Kf7', 'e8=Q+'],
    description: 'With your king in front of the pawn on the sixth rank, step aside and walk the pawn in.',
    notes: { 1: 'Black stepped aside. Move your king to d7 to control the queening path on e7 and e8.',
      3: 'Push the pawn with check. Your king already covers e7 and e8.', 5: 'Advance again with check.',
      7: 'Promote. Your king on d7 protects the new queen.' },
    summary: 'With your king on the sixth rank in front of the pawn, the defender cannot stop it, whoever is to move.'
  },
  {
    id: 'lucena', name: 'Lucena: build a bridge', white: true, accent: 'gold', category: 'Rook endgames',
    fen: '1K6/1P1k4/8/8/8/8/r7/5R2 w - - 0 1', moves: ['Rd1+', 'Ke7', 'Rd4', 'Ra1', 'Kc7', 'Rc1+', 'Kb6', 'Rb1+', 'Kc6', 'Rc1+', 'Kb5', 'Rb1+', 'Rb4'],
    description: 'The most important winning rook ending: shelter your king from checks with your own rook.',
    notes: { 0: 'First cut the enemy king off from the pawn with a check on the d-file.',
      2: 'The key move: lift the rook to the fourth rank. It will block checks later.',
      4: 'Now step out from in front of the pawn.', 6: 'Walk toward your rook to escape the side checks.',
      8: 'Keep approaching. The checks are running out.', 10: 'One more step, and the rook can block.',
      12: 'Block the check with the rook. The bridge is built and the pawn will promote.' },
    summary: 'Cut off the king, lift the rook to the fourth rank, then use it to block the checks. White wins.'
  },
  {
    id: 'philidor', name: 'Philidor: the third-rank defense', white: false, accent: 'mint', category: 'Rook endgames',
    fen: '4k3/1r6/8/3KP3/8/8/7R/8 b - - 0 1', moves: ['Rb6', 'e6', 'Rb1', 'Kd6', 'Rd1+', 'Ke5', 'Re1+'],
    description: 'Hold a rook ending a pawn down: keep the enemy king out, then check from behind.',
    notes: { 0: 'Put your rook on the sixth rank, so the white king cannot advance.',
      2: 'Once the pawn reaches the sixth rank, it no longer shelters the king. Drop the rook all the way back to check from behind.',
      4: 'Check from behind. The king has nowhere to hide.', 6: 'Keep checking. White cannot make progress, so it is a draw.' },
    summary: 'Keep the rook on the third rank until the pawn advances, then check from behind. A textbook draw.'
  },
  {
    id: 'key-squares', name: 'King in front of the pawn', white: true, accent: 'mint', category: 'Pawn endgames',
    fen: '8/8/4k3/8/8/4K3/4P3/8 w - - 0 1', moves: ['Ke4', 'Kd6', 'Kf5', 'Ke7', 'Ke5', 'Kd7', 'Kf6', 'Ke8', 'Ke6', 'Kd8', 'Kf7', 'Kd7', 'e4', 'Kd6', 'Kf6'],
    description: 'Lead with the king, not the pawn. Take the squares ahead of the pawn first.',
    notes: { 0: 'Walk ahead of your pawn and stand opposite the black king.', 2: 'Black stepped aside. Go forward on the other side.',
      4: 'Stand opposite the king again.', 6: 'Go around on the free side.', 8: 'Face the king once more. It has to give way.',
      10: 'Step to f7. From here your king guards e6, e7 and e8.', 12: 'The way is clear. Now push the pawn.',
      14: 'Do not play e5 yet, because the king would take the pawn. Cover e5 first.' },
    summary: 'The king goes first and the pawn follows. Pushing the pawn too early would have thrown the win away.'
  },
  {
    id: 'outside-passer', name: 'The outside passed pawn', white: true, accent: 'gold', category: 'Pawn endgames',
    fen: '8/5p2/3k2p1/7p/P2K3P/6P1/5P2/8 w - - 0 1', moves: ['a5', 'Kc6', 'a6', 'Kb6', 'Kd5', 'Kxa6', 'Kd6', 'Kb5', 'Ke7', 'f5', 'Kf6'],
    description: 'Use a distant passed pawn as bait and win on the other side of the board.',
    notes: { 0: 'Push the a-pawn. Black’s king has to follow it.', 2: 'Pull the king farther away.', 4: 'Leave the pawn and take the center with your king.',
      6: 'Black is busy with the a-pawn. Head for the kingside.', 8: 'Attack the pawn on f7.', 10: 'Go after the pawn on g6.' },
    summary: 'Black’s king is too far away to save the kingside pawns. The a-pawn did its job without promoting.'
  },
  {
    id: 'breakthrough', name: 'Pawn breakthrough', white: true, accent: 'lavender', category: 'Pawn endgames',
    fen: '8/ppp5/8/PPP4k/8/8/6K1/8 w - - 0 1', moves: ['b6', 'cxb6', 'a6', 'bxa6', 'c6', 'Kg6', 'c7', 'Kf7', 'c8=Q'],
    description: 'Three pawns face three pawns. Sacrifice two of them to promote the third.',
    notes: { 0: 'Start with the pawn in the middle.', 2: 'Offer the second pawn and pull the b-pawn away.', 4: 'The c-file is open. Run.',
      6: 'Keep going. The king is one step too slow.', 8: 'Promote to a queen.' },
    summary: 'If Black takes with the a-pawn first, play c6 instead and your a-pawn gets through.'
  },
  {
    id: 'queen-vs-pawn', name: 'Queen against a pawn on the seventh', white: true, accent: 'mint', category: 'Queen endgames',
    fen: '8/8/8/2K5/8/5Q2/3p4/2k5 w - - 0 1', moves: ['Qc3+', 'Kd1', 'Kd4', 'Ke2', 'Qe3+', 'Kd1', 'Kc3', 'Kc1', 'Qxd2+', 'Kb1', 'Qb2#'],
    description: 'Force the king in front of its own pawn, then use the free move to bring your king closer.',
    notes: { 0: 'Give a check that makes the king step in front of its pawn.', 2: 'The pawn is blocked. Use the free move to bring your king closer.',
      4: 'Check again and force the king back in front of the pawn.', 6: 'You have another free move. Come closer.', 8: 'Take the pawn.',
      10: 'Deliver mate with your king’s support.' },
    summary: 'This wins against a b-, d-, e- or g-pawn. Against an a-, c-, f- or h-pawn the defender can often save a draw.'
  },
  {
    id: 'wrong-bishop', name: 'The wrong bishop', white: false, accent: 'gold', category: 'Bishop endgames',
    fen: '3k4/8/8/PK6/3B4/8/8/8 b - - 0 1', moves: ['Kc8', 'Kb6', 'Kb8', 'Be5+', 'Ka8', 'a6'],
    description: 'You are a bishop and a pawn down, but the bishop cannot control the corner. Save the draw.',
    notes: { 0: 'The pawn promotes on a8, a light square, and White’s bishop moves on dark ones. Run to the corner.', 2: 'One more step toward a8.',
      4: 'Go into the corner. The bishop can never drive you out.' },
    summary: 'It is stalemate. A rook pawn and a bishop of the wrong color cannot win once the king reaches the corner.'
  },
  {
    id: 'triangulation', name: 'Lose a move with a triangle', white: true, accent: 'lavender', category: 'Pawn endgames',
    fen: '2k5/8/p1P5/P2K4/8/8/8/8 w - - 0 1', moves: ['Kc4', 'Kd8', 'Kd4', 'Kc8', 'Kd5', 'Kd8', 'Kd6', 'Kc8', 'c7', 'Kb7', 'Kd7'],
    description: 'You want this same position with Black to move. Walk a triangle to pass the turn.',
    notes: { 0: 'Step back to c4. You have more free squares than Black.', 2: 'This is the second side of the triangle. Stay next to d5.',
      4: 'Return to d5. Now it is Black’s move.', 6: 'Black gave way. Step forward to d6.', 8: 'Push the pawn. Black has to leave c8.',
      10: 'Protect the pawn and the promotion square.' },
    summary: 'Your king took three moves to come back to d5 and Black’s king took two to come back to c8, so the turn passed to Black.'
  },
  {
    id: 'reti', name: 'Réti’s double chase', white: true, accent: 'mint', category: 'Pawn endgames',
    fen: '7K/8/k1P5/7p/8/8/8/8 w - - 0 1', moves: ['Kg7', 'h4', 'Kf6', 'Kb6', 'Ke5', 'h3', 'Kd6', 'h2', 'c7', 'h1=Q', 'c8=Q'],
    description: 'Your king looks too slow to catch one pawn or to help the other. One path does both.',
    notes: { 0: 'Walk down the diagonal. It brings you closer to both pawns.', 2: 'Stay on the diagonal.',
      4: 'Step to e5. You threaten to catch the h-pawn and to support your own.', 6: 'Black ran, so support your own pawn.', 8: 'Push the pawn.',
      10: 'Promote right after Black. The game is a draw.' },
    summary: 'Every diagonal step served two goals, and Black could stop only one. Richard Réti composed this study in 1921.'
  },
  {
    id: 'saavedra', name: 'The Saavedra promotion', white: true, accent: 'gold', category: 'Rook endgames',
    fen: '8/8/1KP5/3r4/8/8/8/k7 w - - 0 1', moves: ['c7', 'Rd6+', 'Kb5', 'Rd5+', 'Kb4', 'Rd4+', 'Kb3', 'Rd3+', 'Kc2', 'Rd4', 'c8=R', 'Ra4', 'Kb3'],
    description: 'Your pawn is about to promote, but Black has a stalemate trick ready. Avoid it and win.',
    notes: { 0: 'Push the pawn to the seventh rank.', 2: 'Go down the b-file. On c5 you would let the rook get behind your pawn.', 4: 'Keep going down the b-file.',
      6: 'One more step down.', 8: 'Now attack the rook. The checks are over.', 10: 'After a new queen, Rc4+ forces stalemate. Choose another piece.',
      12: 'You already threaten mate on the a-file. Attack the rook as well.' },
    summary: 'White attacks the rook and threatens Rc1#. Black cannot meet both threats.'
  },
  {
    id: 'vancura', name: 'The Vančura defense', white: false, accent: 'lavender', category: 'Rook endgames',
    fen: 'R7/6k1/P4r2/1K6/8/8/8/8 b - - 0 1', moves: ['Rf5+', 'Kb6', 'Rf6+', 'Kb7', 'Rf7+', 'Kc6', 'Rf6+', 'Kd5', 'Rb6'],
    description: 'Hold a rook ending against an a-pawn by attacking the pawn from the side.',
    notes: { 0: 'White’s king protects the pawn and wants to free the rook. Check from the side.', 2: 'Check from the sixth rank, where the rook also watches the pawn.',
      4: 'Keep checking from a distance.', 6: 'Check from the sixth rank again.', 8: 'The king has left the pawn. Attack it from the side again.' },
    summary: 'Your rook ties White’s rook to the pawn, and your king waits on g7 or h7. White cannot make progress, so it is a draw.'
  },
  {
    id: 'c-pawn-draw', name: 'Save a draw with the c-pawn', white: false, accent: 'mint', category: 'Queen endgames',
    fen: '8/8/8/6K1/1Q6/8/1kp5/8 b - - 0 1', moves: ['Ka1', 'Qc3+', 'Kb1', 'Qb3+', 'Ka1', 'Qxc2'],
    description: 'White has a queen, but your pawn is one step from promotion. Use the corner.',
    notes: { 0: 'Do not block your own pawn. Step into the corner.', 2: 'Come back and protect the pawn.', 4: 'Stay away from c1. Leave the pawn and go to the corner.' },
    summary: 'Taking the pawn is stalemate, and if White does not take it, the king never gets time to come closer. It is a draw.'
  }
]

export function schedule(previous, solved, now = Date.now()) {
  const streak = solved ? (previous?.streak || 0) + 1 : 0
  const days = [1, 3, 7, 14, 30, 60]
  const interval = solved ? days[Math.min(streak - 1, days.length - 1)] * 86400000 : 600000
  return { streak, dueAt: now + interval, attempts: (previous?.attempts || 0) + 1, lastSolvedAt: solved ? now : previous?.lastSolvedAt }
}

export function orderedDrills(games, reports, attempts, now = Date.now()) {
  return games.flatMap(game => {
    const report = reports[game.id]
    const seen = new Set()
    return [...(report?.moments || []), ...(report?.drills || [])].filter(item => !seen.has(item.ply) && seen.add(item.ply))
      .map(moment => ({ ...moment, id: game.id + '#' + moment.ply, game }))
  }).sort((first, second) => {
    const a = attempts[first.id]?.dueAt || 0
    const b = attempts[second.id]?.dueAt || 0
    return Number(a > now) - Number(b > now) || a - b || second.impact - first.impact
  })
}

export function trainingFocus(drills) {
  const groups = new Map()
  for (const drill of drills) {
    const games = groups.get(drill.theme) || new Set()
    games.add(drill.game.id)
    groups.set(drill.theme, games)
  }
  return [...groups.entries()].map(([theme, games]) => ({ theme, count: games.size }))
    .sort((first, second) => second.count - first.count)
}
