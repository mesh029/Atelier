/** Exact study export the product should feel native with. Extra [%cal]/[%csl] marks
 *  are kept only on key teaching moments so the board stays readable while playback
 *  still has Lichess-style visual guidance. Author prose is present on every phase of
 *  the game so the study rail never goes silent after the opening. */
export const corzoCapablancaPgn = `[Event "Rau'l Capablanca: J. Corzo - Capablanca Havana match(8) 1901 Vienna Gambit"]
[Date "1901.??.??"]
[Result "*"]
[Variant "Standard"]
[ECO "C25"]
[Opening "Vienna Gambit, with Max Lange Defense: Hamppe-Allgaier Gambit, Thorold Variation"]
[StudyName "Rau'l Capablanca"]
[ChapterName "J. Corzo - Capablanca Havana match(8) 1901 Vienna Gambit"]
[ChapterURL "https://lichess.org/study/TzIRgYvO/mxPU6tqy"]
[Annotator "https://lichess.org/@/king_slayer101"]
[Orientation "white"]
[White "J. Corzo"]
[Black "Capablanca"]

{ Before the first move: Match Game 8, Havana 1901. Corzo chooses the Vienna Gambit; Capablanca accepts and meets the Allgaier sacrifice, then famously returns material to open lines against White’s king. Watch how initiative and king safety outweigh the temporary piece count — step the board for every concrete move. }
1. e4 { Corzo opens 1.e4 — the Vienna setup is already on his mind. } 1... e5 { Capablanca answers in classical style and stakes a claim in the centre. } 2. Nc3 { Vienna move-order: White delays Nf3 so that f2-f4 can come without a pin on the knight. } 2... Nc6 { [%cal Gf2f3] The quieter developing move Nf3 is also in the air. } 3. f4 { The Vienna Gambit — White offers a pawn for open lines and a lead in development. } 3... exf4 { Capablanca accepts. The question is whether White can prove compensation before Black consolidates. } 4. Nf3 { [%csl Gf4] White gambits the f-pawn and races for development. } 4... g5 { [%csl Ge5][%cal Gd8g5,Gd2d4] Black clamps the extra pawn and prepares the kingside advance. } 5. h4 { The Allgaier idea — pry open the kingside and force ...g4 so the knight can leap to g5. } 5... g4 { Forced if Black wants to keep the pawn chain; the kingside is becoming a battlefield. } 6. Ng5 { Into the Allgaier: the knight eyes f7 and invites the sacrifice. } 6... h6 { Capablanca asks the knight what it is doing on g5. } 7. Nxf7 { The thematic sacrifice — White hopes the exposed black king will repay the piece. } 7... Kxf7 { Capablanca takes. Material is now a piece for two pawns, and the king must find shelter. } 8. d4 { Open the centre while Black’s king is stuck on f7. } 8... d5 { Capablanca strikes back in the centre rather than running. } 9. exd5 { The e-file opens; both sides’ kings feel the draught. } 9... Qe7+ { Check that gains a tempo and prepares to dump the extra piece later for initiative. } 10. Kf2 { White’s king steps up — there is no quiet castling in this line. } 10... g3+ { Softening the dark squares and forcing the king further. } 11. Kg1 { White's king looks tucked away, but the dark squares are soft. } 11... Nxd4! { [%cal Gd1d4,Ge7c5,Gc3b5,Gd4e2] Capablanca returns the piece to rip open the centre. } 12. Qxd4 { White must take — otherwise the knight sits on a monster outpost. } 12... Qc5 { Pin and pressure: Capablanca wants queens on the board only on his terms. } 13. Ne2 { Defending and hoping to untangle. } 13... Qb6! { [%csl Gc1][%cal Gf8c5] The queen threatens Bc5 and forces White to trade. } 14. Qxb6 { White has little choice — the queens come off. } 14... axb6 { Open a-file for the rook; Black’s structure is ugly but every piece wakes up. } 15. Nd4 { White tries to plant a knight in the centre and hold the dark squares. } 15... Bc5 { Capablanca develops with tempo against the knight and the f2 soft spots. } 16. c3 { Bolstering d4, but the queenside dark squares remain tender. } 16... Ra4 { The rook swings into the attack — fourth-rank lift against the shaky white centre. } 17. Be2 { White develops, still hoping to survive the initiative. } 17... Bxd4+ { Capablanca removes the best defender and opens lines toward the king. } 18. cxd4 { The centre opens further; Black’s rook is ready to plant on d4. } 18... Rxd4 { Material is roughly level again, but White’s king and uncoordinated pieces are the story. } 19. b3 { Creating luft for the bishop, yet softening more light squares. } 19... Nf6 { The last minor piece joins; ...Ng4 and ...Ne4 ideas appear. } 20. Bb2 { White finally develops the bishop — too late to stop the rook invasion. } 20... Rd2 { Seventh-rank pressure. White’s pieces trip over each other. } 21. Bh5+ { A check that looks active, but Capablanca has calculated the trade. } 21... Nxh5 { Taking calmly — the discovered threats matter more than the bishop. } 22. Bxh8 { White wins the exchange on paper; Capablanca cares about the king hunt. } 22... f3 { Opening the g-file and cutting White’s king from shelter. } 23. gxf3 { Forced; the kingside pawns dissolve. } 23... Nf4 { The knight hops in — mates and forks hang in the air. } 24. Be5 { White tries to return material and block a file. } 24... Rg2+ { Capablanca’s rook reaches the second rank; the king is driven into the open. } 25. Kf1 { Nowhere safe — the net is closing. } 25... Rf2+ { Keep checking; each move improves the pieces. } 26. Ke1 { The king’s march ends in the centre. } 26... Nd3+ { The final fork/mate net — Capablanca’s return of material has completely justified itself. } *`

export const corzoCapablancaMeta = {
  id: 'corzo-capablanca',
  title: 'Corzo – Capablanca, Havana 1901',
  subtitle: 'VIENNA GAMBIT · SAMPLE STUDY',
  copy: 'Match Game 8, Havana 1901. Corzo chooses the Vienna Gambit; Capablanca accepts and meets the Allgaier sacrifice, then returns material to open the centre and hunt White’s king. Read the idea first — then unlock the board and step every move. Initiative and king safety outweigh the temporary piece count.',
  takeaway: 'When material is returned, ask which lines open and which king becomes the real target.',
  white: 'J. Corzo',
  black: 'Capablanca',
}
