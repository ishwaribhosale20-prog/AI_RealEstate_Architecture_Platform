from typing import Tuple

CONSTRUCTION_RATE = 2000


def calculate_budget_fit(estimated_cost: int, budget: int) -> int:
    if budget <= 0:
        return 50

    if estimated_cost <= budget:
        diff = budget - estimated_cost
        return min(100, 80 + int((diff / budget) * 20))

    overflow_ratio = (estimated_cost - budget) / budget
    score = max(30, 100 - int(overflow_ratio * 70))
    return score


def calculate_space_efficiency(usable_area: int, built_up_area: int) -> int:
    if built_up_area <= 0:
        return 0
    score = int((usable_area / built_up_area) * 100)
    return min(100, max(0, score))


def calculate_overall_score(space_efficiency: int, budget_fit: int, requirement_score: int = 100) -> int:
    score = int((space_efficiency * 0.5) + (budget_fit * 0.3) + (requirement_score * 0.2))
    return min(100, max(0, score))


def estimate_cost(built_up_area: int) -> int:
    return built_up_area * CONSTRUCTION_RATE
