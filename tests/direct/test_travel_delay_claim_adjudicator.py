import json
import sys


POLICY = "policy-001"
CLAIM = "claim-001"
POLICY_URL = "https://insurer.example.org/policies/policy-001"
EVIDENCE_URL = "https://flight.example.org/status/AB123"
SCHEDULED = "2026-12-20"
DEADLINE = "2026-12-31"
FILED = "2026-12-22"
MAX_PAYOUT = 1_000_000

POLICY_TEXT = (
    "Flight AB123 on 2026-12-20. Coverage requires proof that matches the "
    "insured flight and date, a covered disruption reason, and at least one "
    "covered event: cancellation, a delay of six hours or more, or a missed "
    "connection. Claims must be filed by 2026-12-31."
)

EVIDENCE_TEXT = (
    "Flight AB123 departed on 2026-12-20 and arrived 13 hours late because of "
    "an airline crew scheduling disruption. The disruption is not excluded by "
    "the policy."
)


def _mock(vm, policy=POLICY_TEXT, evidence=EVIDENCE_TEXT, finding=None):
    vm.mock_web(
        r".*insurer\.example\.org/policies/policy-001.*",
        {"status": 200, "body": policy},
    )
    vm.mock_web(
        r".*flight\.example\.org/status/AB123.*",
        {"status": 200, "body": evidence},
    )
    if finding is not None:
        vm.mock_llm(r".*TRAVEL DELAY CLAIM REVIEW.*", json.dumps(finding))


def _finding(
    present=31,
    severity=3,
    consistency="consistent",
    reasoning="Policy and flight status match.",
):
    return {
        "present": present,
        "severity": severity,
        "consistency": consistency,
        "reasoning": reasoning,
    }


def _register(
    contract,
    vm,
    holder,
    mask=31,
    deadline=DEADLINE,
    scheduled=SCHEDULED,
    payout=MAX_PAYOUT,
):
    vm.sender = holder
    contract.register_policy(
        POLICY,
        "AB123",
        scheduled,
        POLICY_URL,
        mask,
        deadline,
        payout,
    )


def _warp(vm, date):
    timestamp = date + "T12:00:00Z"
    vm.warp(timestamp)
    gl = sys.modules.get("genlayer.gl")
    if gl is not None and hasattr(gl, "message_raw"):
        gl.message_raw["datetime"] = timestamp


def _file(
    contract,
    vm,
    claimant,
    filed=FILED,
    evidence_url=EVIDENCE_URL,
    warp=True,
):
    if warp:
        _warp(vm, filed)
    vm.sender = claimant
    contract.file_claim(CLAIM, POLICY, evidence_url, filed)


def test_cancelled_flight_is_approved_at_full_payout(
    direct_vm, direct_deploy, direct_alice, direct_bob
):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    _register(contract, direct_vm, direct_alice, mask=1 | 8 | 16)
    _file(contract, direct_vm, direct_bob)
    _mock(
        direct_vm,
        finding=_finding(
            present=1 | 8 | 16,
            severity=4,
            reasoning="Cancelled flight with matching policy proof.",
        ),
    )

    contract.assess_claim(CLAIM)

    result = contract.get_claim(CLAIM)
    assert result["state"] == 1
    assert result["decision"] == 1
    assert result["severity"] == 4
    assert result["severity_label"] == "cancelled"
    assert result["payout_bps"] == 10000
    assert int(contract.payout_amount(CLAIM)) == MAX_PAYOUT
    assert contract.is_claim_approved(CLAIM) is True


def test_twelve_hour_delay_is_approved_at_full_payout(
    direct_vm, direct_deploy, direct_alice, direct_bob
):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    _register(contract, direct_vm, direct_alice)
    _file(contract, direct_vm, direct_bob)
    _mock(direct_vm, finding=_finding(present=31, severity=3))

    contract.assess_claim(CLAIM)

    result = contract.get_claim(CLAIM)
    assert result["decision"] == 1
    assert result["payout_bps"] == 10000
    assert int(contract.payout_amount(CLAIM)) == MAX_PAYOUT


def test_eight_to_twelve_hour_delay_pays_75_percent(
    direct_vm, direct_deploy, direct_alice, direct_bob
):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    _register(contract, direct_vm, direct_alice)
    _file(contract, direct_vm, direct_bob)
    _mock(direct_vm, finding=_finding(present=31, severity=2))

    contract.assess_claim(CLAIM)

    result = contract.get_claim(CLAIM)
    assert result["decision"] == 1
    assert result["severity_label"] == "delay_8_to_12h"
    assert result["payout_bps"] == 7500
    assert int(contract.payout_amount(CLAIM)) == 750_000


def test_six_to_eight_hour_delay_pays_50_percent(
    direct_vm, direct_deploy, direct_alice, direct_bob
):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    _register(contract, direct_vm, direct_alice)
    _file(contract, direct_vm, direct_bob)
    _mock(direct_vm, finding=_finding(present=31, severity=1))

    contract.assess_claim(CLAIM)

    result = contract.get_claim(CLAIM)
    assert result["decision"] == 1
    assert result["payout_bps"] == 5000
    assert int(contract.payout_amount(CLAIM)) == 500_000


def test_extra_evidence_bits_do_not_block_approval(
    direct_vm, direct_deploy, direct_alice, direct_bob
):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    _register(contract, direct_vm, direct_alice, mask=1 | 8 | 16)
    _file(contract, direct_vm, direct_bob)
    _mock(direct_vm, finding=_finding(present=31, severity=4))

    contract.assess_claim(CLAIM)

    result = contract.get_claim(CLAIM)
    assert result["decision"] == 1
    assert result["missing_mask"] == 0
    assert result["payout_bps"] == 10000


def test_missing_flight_match_is_denied(
    direct_vm, direct_deploy, direct_alice, direct_bob
):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    _register(contract, direct_vm, direct_alice)
    _file(contract, direct_vm, direct_bob)
    _mock(direct_vm, finding=_finding(present=15, severity=3))

    contract.assess_claim(CLAIM)

    result = contract.get_claim(CLAIM)
    assert result["decision"] == 2
    assert result["missing_mask"] == 16
    assert "proof_matches_policy" in result["missing"]
    assert result["payout_bps"] == 0
    assert int(contract.payout_amount(CLAIM)) == 0
    assert contract.is_claim_approved(CLAIM) is False


def test_no_severity_is_denied_even_when_mask_is_full(
    direct_vm, direct_deploy, direct_alice, direct_bob
):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    _register(contract, direct_vm, direct_alice)
    _file(contract, direct_vm, direct_bob)
    _mock(direct_vm, finding=_finding(present=31, severity=0))

    contract.assess_claim(CLAIM)

    result = contract.get_claim(CLAIM)
    assert result["decision"] == 2
    assert result["severity_label"] == "none"
    assert result["payout_bps"] == 0


def test_late_claim_is_denied(
    direct_vm, direct_deploy, direct_alice, direct_bob
):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    _register(contract, direct_vm, direct_alice)
    _file(contract, direct_vm, direct_bob, filed="2027-01-01")
    _mock(direct_vm, finding=_finding(present=31, severity=4))

    contract.assess_claim(CLAIM)

    result = contract.get_claim(CLAIM)
    assert result["decision"] == 2
    assert result["payout_bps"] == 0
    assert "deadline" in result["reasoning"]


def test_backdated_claim_is_rejected(
    direct_vm, direct_deploy, direct_alice, direct_bob
):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    _register(contract, direct_vm, direct_alice)
    _warp(direct_vm, "2027-01-01")
    try:
        _file(
            contract,
            direct_vm,
            direct_bob,
            filed=FILED,
            warp=False,
        )
        raised = False
    except Exception:
        raised = True
    assert raised is True


def test_unreadable_policy_needs_review(
    direct_vm, direct_deploy, direct_alice, direct_bob
):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    _register(contract, direct_vm, direct_alice)
    _file(contract, direct_vm, direct_bob)
    _mock(direct_vm, policy="")

    contract.assess_claim(CLAIM)

    result = contract.get_claim(CLAIM)
    assert result["decision"] == 3
    assert result["consistency"] == "insufficient"
    assert result["present_mask"] == 0
    assert result["severity"] == 0
    assert result["payout_bps"] == 0
    assert result["reasoning"] == (
        "flight evidence insufficient; policy or flight evidence could not be read"
    )


def test_unreadable_evidence_needs_review(
    direct_vm, direct_deploy, direct_alice, direct_bob
):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    _register(contract, direct_vm, direct_alice)
    _file(contract, direct_vm, direct_bob)
    _mock(direct_vm, evidence="")

    contract.assess_claim(CLAIM)

    result = contract.get_claim(CLAIM)
    assert result["decision"] == 3
    assert result["consistency"] == "insufficient"
    assert contract.is_claim_approved(CLAIM) is False


def test_conflicting_evidence_needs_review(
    direct_vm, direct_deploy, direct_alice, direct_bob
):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    _register(contract, direct_vm, direct_alice)
    _file(contract, direct_vm, direct_bob)
    _mock(
        direct_vm,
        finding=_finding(present=31, severity=3, consistency="conflicting"),
    )

    contract.assess_claim(CLAIM)

    result = contract.get_claim(CLAIM)
    assert result["decision"] == 3
    assert result["consistency"] == "conflicting"
    assert result["payout_bps"] == 0


def test_duplicate_claim_is_rejected(
    direct_vm, direct_deploy, direct_alice, direct_bob
):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    _register(contract, direct_vm, direct_alice)
    _file(contract, direct_vm, direct_bob)
    try:
        _file(contract, direct_vm, direct_bob)
        raised = False
    except Exception:
        raised = True
    assert raised is True


def test_duplicate_policy_is_rejected(
    direct_vm, direct_deploy, direct_alice
):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    _register(contract, direct_vm, direct_alice)
    try:
        _register(contract, direct_vm, direct_alice)
        raised = False
    except Exception:
        raised = True
    assert raised is True


def test_invalid_required_mask_is_rejected(
    direct_vm, direct_deploy, direct_alice
):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    try:
        _register(contract, direct_vm, direct_alice, mask=0)
        raised = False
    except Exception:
        raised = True
    assert raised is True


def test_invalid_scheduled_date_is_rejected(
    direct_vm, direct_deploy, direct_alice
):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    try:
        _register(contract, direct_vm, direct_alice, scheduled="2026-02-30")
        raised = False
    except Exception:
        raised = True
    assert raised is True


def test_deadline_before_flight_is_rejected(
    direct_vm, direct_deploy, direct_alice
):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    try:
        _register(
            contract,
            direct_vm,
            direct_alice,
            scheduled="2026-12-20",
            deadline="2026-12-19",
        )
        raised = False
    except Exception:
        raised = True
    assert raised is True


def test_non_positive_payout_is_rejected(
    direct_vm, direct_deploy, direct_alice
):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    try:
        _register(contract, direct_vm, direct_alice, payout=0)
        raised = False
    except Exception:
        raised = True
    assert raised is True


def test_non_https_urls_are_rejected(
    direct_vm, direct_deploy, direct_alice, direct_bob
):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    direct_vm.sender = direct_alice
    try:
        contract.register_policy(
            POLICY,
            "AB123",
            SCHEDULED,
            "http://insurer.example.org/policy",
            31,
            DEADLINE,
            MAX_PAYOUT,
        )
        raised = False
    except Exception:
        raised = True
    assert raised is True

    _register(contract, direct_vm, direct_alice)
    try:
        _file(
            contract,
            direct_vm,
            direct_bob,
            evidence_url="http://flight.example.org/status",
        )
        raised = False
    except Exception:
        raised = True
    assert raised is True


def test_only_policy_holder_can_withdraw(
    direct_vm, direct_deploy, direct_alice, direct_bob
):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    _register(contract, direct_vm, direct_alice)
    direct_vm.sender = direct_bob
    try:
        contract.withdraw_policy(POLICY)
        raised = False
    except Exception:
        raised = True
    assert raised is True


def test_withdrawn_policy_rejects_new_claim(
    direct_vm, direct_deploy, direct_alice, direct_bob
):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    _register(contract, direct_vm, direct_alice)
    direct_vm.sender = direct_alice
    contract.withdraw_policy(POLICY)
    try:
        _file(contract, direct_vm, direct_bob)
        raised = False
    except Exception:
        raised = True
    assert raised is True


def test_withdrawn_policy_invalidates_existing_approval(
    direct_vm, direct_deploy, direct_alice, direct_bob
):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    _register(contract, direct_vm, direct_alice)
    _file(contract, direct_vm, direct_bob)
    _mock(direct_vm, finding=_finding(present=31, severity=4))

    contract.assess_claim(CLAIM)
    assert contract.is_claim_approved(CLAIM) is True

    direct_vm.sender = direct_alice
    contract.withdraw_policy(POLICY)

    assert contract.get_policy(POLICY)["state"] == 2
    assert contract.is_claim_approved(CLAIM) is False


def test_only_claimant_can_withdraw_claim(
    direct_vm, direct_deploy, direct_alice, direct_bob
):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    _register(contract, direct_vm, direct_alice)
    _file(contract, direct_vm, direct_bob)
    direct_vm.sender = direct_alice
    try:
        contract.withdraw_claim(CLAIM)
        raised = False
    except Exception:
        raised = True
    assert raised is True


def test_withdrawn_claim_closes_gate_and_cannot_be_assessed(
    direct_vm, direct_deploy, direct_alice, direct_bob
):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    _register(contract, direct_vm, direct_alice)
    _file(contract, direct_vm, direct_bob)
    direct_vm.sender = direct_bob
    contract.withdraw_claim(CLAIM)

    assert contract.get_claim(CLAIM)["state"] == 2
    assert contract.is_claim_approved(CLAIM) is False
    try:
        contract.assess_claim(CLAIM)
        raised = False
    except Exception:
        raised = True
    assert raised is True


def test_repeat_assessment_is_rejected(
    direct_vm, direct_deploy, direct_alice, direct_bob
):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    _register(contract, direct_vm, direct_alice)
    _file(contract, direct_vm, direct_bob)
    _mock(direct_vm, finding=_finding(present=31, severity=4))
    contract.assess_claim(CLAIM)
    try:
        contract.assess_claim(CLAIM)
        raised = False
    except Exception:
        raised = True
    assert raised is True


def test_fail_closed_leader_requires_the_exact_payload(direct_deploy):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    good = {
        "present": 0,
        "severity": 0,
        "consistency": "insufficient",
        "reasoning": "policy or flight evidence could not be read",
    }
    assert contract._is_fail_closed(good) is True
    assert contract._is_fail_closed(
        {
            "present": 1,
            "severity": 0,
            "consistency": "insufficient",
            "reasoning": good["reasoning"],
        }
    ) is False
    assert contract._is_fail_closed(
        {
            "present": 0,
            "severity": 1,
            "consistency": "insufficient",
            "reasoning": good["reasoning"],
        }
    ) is False
    assert contract._is_fail_closed(
        {
            "present": 0,
            "severity": 0,
            "consistency": "consistent",
            "reasoning": good["reasoning"],
        }
    ) is False
    assert contract._is_fail_closed("garbage") is False


def test_unknown_claim_has_no_payout(direct_deploy):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    assert int(contract.payout_amount("missing")) == 0
    assert contract.is_claim_approved("missing") is False


def test_list_by_policy_returns_only_its_claims(
    direct_vm, direct_deploy, direct_alice, direct_bob
):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    _register(contract, direct_vm, direct_alice)
    _file(contract, direct_vm, direct_bob)

    assert contract.list_by_policy(POLICY) == [CLAIM]
    assert contract.list_by_policy("other-policy") == []


def test_policy_meta_is_stable(direct_deploy):
    contract = direct_deploy("contracts/travel_delay_claim_adjudicator.py")
    policy = contract.policy_meta()
    assert policy["policy_version"] == "travel-delay-claim-v1"
    assert policy["approved"] == 1
    assert policy["denied"] == 2
    assert policy["review_required"] == 3
    assert policy["flight_cancelled"] == 1
    assert policy["delay_6h"] == 2
    assert policy["missed_connection"] == 4
    assert policy["covered_reason"] == 8
    assert policy["proof_matches_policy"] == 16
    assert policy["all_criteria"] == 31
    assert policy["severity_cancelled"] == 4
