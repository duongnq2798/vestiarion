// SPDX-License-Identifier: MIT
pragma solidity 0.8.37;

import {VestiarionSpendingLimitV2} from "../../contracts/VestiarionSpendingLimitV2.sol";
import {MockTokenMessenger, MockUSDC, TestBase} from "./Support.sol";

contract VestiarionSpendingLimitV2Test is TestBase {
    address internal constant TREASURY = address(0xA1);
    address internal constant AGENT = address(0xA6);
    address internal constant VENDOR = address(0xB2);
    address internal constant STRANGER = address(0xC3);
    bytes32 internal constant RECIPIENT = bytes32(uint256(uint160(address(0xB2))));
    uint32 internal constant BASE = 6;
    uint32 internal constant ARBITRUM = 3;
    uint256 internal constant USDC = 1_000_000;
    uint256 internal constant NOW = 1_800_000_000;

    MockUSDC internal usdc;
    MockTokenMessenger internal messenger;
    VestiarionSpendingLimitV2 internal limit;

    function setUp() public {
        vm.warp(NOW);
        usdc = new MockUSDC();
        messenger = new MockTokenMessenger(usdc);
        limit = new VestiarionSpendingLimitV2(address(usdc), TREASURY, AGENT, address(messenger), (1 << BASE) | (1 << ARBITRUM), 50 * USDC, 150 * USDC);
        usdc.mint(TREASURY, 1_000 * USDC);
        vm.prank(TREASURY);
        usdc.approve(address(limit), type(uint256).max);
    }

    function _across(uint256 amount, uint256 maxFee, uint32 domain, bytes32 ref) internal {
        vm.prank(AGENT);
        limit.payAcrossChains(amount, maxFee, domain, RECIPIENT, ref);
    }

    function test_pay_same_chain() public {
        vm.prank(AGENT);
        limit.pay(VENDOR, 10 * USDC, "r1");
        eq(usdc.balanceOf(VENDOR), 10 * USDC, "vendor");
        eq(limit.spentToday(), 10 * USDC, "spent");
    }

    function test_pay_across_chains_burns_amount_and_fee() public {
        _across(10 * USDC, 100_000, BASE, "x1");
        eq(messenger.lastAmount(), 10 * USDC + 100_000, "burned total");
        eq(messenger.lastDomain(), BASE, "domain");
        check(messenger.lastRecipient() == RECIPIENT, "recipient");
        eq(messenger.lastMaxFee(), 100_000, "maxFee");
        eq(messenger.lastFinality(), limit.FAST_FINALITY(), "finality");
        check(messenger.lastCaller() == bytes32(0), "any caller");
        check(keccak256(messenger.lastHook()) == keccak256(abi.encodePacked(limit.FORWARD_HOOK())), "forward hook");
        eq(usdc.balanceOf(TREASURY), 1_000 * USDC - 10 * USDC - 100_000, "treasury paid total");
        eq(usdc.balanceOf(address(limit)), 0, "contract holds nothing");
        eq(usdc.allowance(address(limit), address(messenger)), 0, "no allowance left");
        eq(limit.spentToday(), 10 * USDC + 100_000, "fee counted");
    }

    function test_only_agent_pays_across() public {
        vm.expectRevert(abi.encodeWithSelector(VestiarionSpendingLimitV2.NotAgent.selector));
        vm.prank(STRANGER);
        limit.payAcrossChains(USDC, 0, BASE, RECIPIENT, "x1");
    }

    function test_domain_must_be_allowed() public {
        vm.expectRevert(abi.encodeWithSelector(VestiarionSpendingLimitV2.DomainNotAllowed.selector, uint32(5)));
        _across(USDC, 0, 5, "x1");
        // A domain past bit 255 shifts to zero and is refused, not wrapped onto an allowed bit.
        vm.expectRevert(abi.encodeWithSelector(VestiarionSpendingLimitV2.DomainNotAllowed.selector, uint32(256 + BASE)));
        _across(USDC, 0, 256 + BASE, "x2");
        _across(USDC, 0, ARBITRUM, "x3");
    }

    function test_fee_cap() public {
        // 10% of 1 USDC is 0.1 USDC.
        vm.expectRevert(abi.encodeWithSelector(VestiarionSpendingLimitV2.FeeTooHigh.selector, 100_001, 100_000));
        _across(USDC, 100_001, BASE, "x1");
        // 10% of 40 USDC is 4 USDC, capped at 2 USDC.
        vm.expectRevert(abi.encodeWithSelector(VestiarionSpendingLimitV2.FeeTooHigh.selector, 2_000_001, 2_000_000));
        _across(40 * USDC, 2_000_001, BASE, "x2");
        _across(40 * USDC, 2_000_000, BASE, "x3");
    }

    function test_daily_figure_counts_fee() public {
        vm.expectRevert(abi.encodeWithSelector(VestiarionSpendingLimitV2.OverDailyLimit.selector, 0, 50 * USDC + 1, 50 * USDC));
        _across(50 * USDC, 1, BASE, "x1");
    }

    function test_refs_shared_between_functions() public {
        vm.prank(AGENT);
        limit.pay(VENDOR, USDC, "r1");
        vm.expectRevert(abi.encodeWithSelector(VestiarionSpendingLimitV2.AlreadyPaid.selector, bytes32("r1")));
        _across(USDC, 0, BASE, "r1");
    }

    function test_rejects_empty_payment_across() public {
        vm.expectRevert(abi.encodeWithSelector(VestiarionSpendingLimitV2.InvalidPayment.selector));
        vm.prank(AGENT);
        limit.payAcrossChains(USDC, 0, BASE, bytes32(0), "x1");
        vm.expectRevert(abi.encodeWithSelector(VestiarionSpendingLimitV2.InvalidPayment.selector));
        vm.prank(AGENT);
        limit.payAcrossChains(0, 0, BASE, RECIPIENT, "x1");
    }

    function test_rejects_zero_addresses_at_setup() public {
        vm.expectRevert(abi.encodeWithSelector(VestiarionSpendingLimitV2.InvalidSetup.selector));
        new VestiarionSpendingLimitV2(address(usdc), TREASURY, AGENT, address(0), 1 << BASE, USDC, 0);
    }

    /// F-11: if the messenger pulls less than the total, the call reverts instead of leaving money in the contract.
    function test_F11_refuses_to_keep_a_balance() public {
        messenger.setTakeLess(true);
        vm.expectRevert(abi.encodeWithSelector(VestiarionSpendingLimitV2.BalanceLeft.selector));
        _across(USDC, 0, BASE, "x1");
        eq(usdc.balanceOf(TREASURY), 1_000 * USDC, "treasury untouched");
        check(!limit.paid("x1"), "ref not spent");
    }

    /// F-06: tokens sent straight to the contract stay there, and do not break later payouts.
    function test_F06_stray_tokens_do_not_block_payouts() public {
        usdc.mint(address(limit), 3 * USDC);
        _across(USDC, 0, BASE, "x1");
        eq(usdc.balanceOf(address(limit)), 3 * USDC, "stray tokens untouched");
    }

    /// F-03 (open): the constructor accepts the treasury as the agent.
    function test_F03_open_agent_may_equal_treasury() public {
        VestiarionSpendingLimitV2 same = new VestiarionSpendingLimitV2(address(usdc), TREASURY, TREASURY, address(messenger), 1 << BASE, USDC, 0);
        check(same.agent() == same.owner(), "agent is owner");
    }

    /// F-04 (open): `pay` accepts the contract itself as the payee.
    function test_F04_open_pay_to_contract_strands_funds() public {
        vm.prank(AGENT);
        limit.pay(address(limit), USDC, "r1");
        eq(usdc.balanceOf(address(limit)), USDC, "stranded");
    }

    /// F-14: FORWARD_HOOK is "cctp-forward" padded to 32 bytes.
    function test_F14_forward_hook_spells_cctp_forward() public view {
        check(limit.FORWARD_HOOK() == bytes32("cctp-forward"), "hook");
    }

    /// Fuzz: a payout either reverts or burns exactly amount + maxFee, and the contract ends with nothing.
    function testFuzz_payout_burns_exact_total(uint64 amount, uint64 maxFee) public {
        uint256 a = bound(amount, 1, 45 * USDC);
        uint256 cap = (a * 1000) / 10_000;
        if (cap > 2 * USDC) cap = 2 * USDC;
        uint256 f = cap == 0 ? 0 : uint256(maxFee) % (cap + 1);
        _across(a, f, BASE, "fz");
        eq(messenger.lastAmount(), a + f, "burned");
        eq(usdc.balanceOf(address(limit)), 0, "empty");
    }

    function bound(uint256 x, uint256 lo, uint256 hi) internal pure returns (uint256) {
        return lo + (x % (hi - lo + 1));
    }
}
