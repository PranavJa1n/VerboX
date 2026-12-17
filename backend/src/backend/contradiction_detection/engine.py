import itertools
from threading import Lock
from backend.contradiction_detection.stage2 import Stage2
from backend.contradiction_detection.schema import ContradictionReport


class AgnosticContradictionEngine:
    def __init__(self):
        self.stage1 = None
        self._model_lock = Lock()
        self.stage2 = None

    def candidates(self, claims: list[str]) -> list[tuple[str, str]]:
        unique = dict.fromkeys(claims)
        if len(unique) < 2:
            return []
        # Only comparison workers need spaCy. Keep it off the API startup path.
        with self._model_lock:
            if self.stage1 is None:
                from backend.contradiction_detection.stage1 import Stage1

                self.stage1 = Stage1()
        chunks = {text: self.stage1.chunk(text) for text in unique}
        return [(a, b) for a, b in itertools.combinations(chunks, 2) if chunks[a] & chunks[b]]

    def check_pairs(self, pairs):
        if not self.stage2:
            self.stage2 = Stage2()
        conflicts = []
        for a, b in pairs:
            report: ContradictionReport = self.stage2.check([a, b])
            if report.is_contradictory:
                conflicts.append(
                    {
                        "statement_a": a,
                        "statement_b": b,
                        "severity": report.confidence_score,
                        "reasoning": report.reasoning,
                    }
                )
        return conflicts

    def analyze_swarm_claims(self, claims: list[str]) -> list[dict]:
        return self.check_pairs(self.candidates(claims))
