// SPDX-License-Identifier: MIT
pragma solidity 0.8.37;

import {VestiarionSpendingLimit} from "../../contracts/VestiarionSpendingLimit.sol";
import {MockUSDC, TestBase} from "./Support.sol";

contract VestiarionSpendingLimitTest is TestBase {
    address internal constant TREASURY = address(0xA1);
    address internal constant AGENT = address(0xA6);
    address internal constant VENDOR = address(0xB2);
    address internal constant STRANGER = address(0xC3);
    uint256 internal constant USDC = 1_000_000;
    uint256 internal constant NOW = 1_800_000_000;

    MockUSDC internal usdc;
    VestiarionSpendingLimit internal limit;

    function setUp() public {
        vm.warp(NOW);
        usdc = new MockUSDC();
        limit = new VestiarionSpendingLimit(address(usdc), TREASURY, AGENT, 50 * USDC, 150 * USDC);
        usdc.mint(TREASURY, 1_000 * USDC);
        vm.prank(TREASURY);
        usdc.approve(address(limit), type(uint256).max);
    }

    function _pay(uint256 amount, bytes32 ref) internal {
        vm.prank(AGENT);
        limit.pay(VENDOR, amount, ref);
    }

    function test_pays_vendor_from_treasury() public {
        _pay(10 * USDC, "r1");
        eq(usdc.balanceOf(VENDOR), 10 * USDC, "vendor");
        eq(usdc.balanceOf(TREASURY), 990 * USDC, "treasury");
        eq(usdc.balanceOf(address(limit)), 0, "contract holds nothing");
        eq(limit.spentToday(), 10 * USDC, "spent today");
        check(limit.paid("r1"), "ref marked");
    }

    function test_only_agent_pays() public {
        vm.expectRevert(abi.encodeWithSelector(VestiarionSpendingLimit.NotAgent.selector));
        vm.prank(STRANGER);
        limit.pay(VENDOR, USDC, "r1");
        vm.expectRevert(abi.encodeWithSelector(VestiarionSpendingLimit.NotAgent.selector));
        vm.prank(TREASURY);
        limit.pay(VENDOR, USDC, "r1");
    }

    function test_each_ref_paid_once() public {
        _pay(USDC, "r1");
        vm.expectRevert(abi.encodeWithSelector(VestiarionSpendingLimit.AlreadyPaid.selector, bytes32("r1")));
        vm.prank(AGENT);
        limit.pay(VENDOR, USDC, "r1");
    }

    function test_daily_figure() public {
        _pay(40 * USDC, "r1");
        vm.expectRevert(abi.encodeWithSelector(VestiarionSpendingLimit.OverDailyLimit.selector, 40 * USDC, 11 * USDC, 50 * USDC));
        vm.prank(AGENT);
        limit.pay(VENDOR, 11 * USDC, "r2");
        _pay(10 * USDC, "r3");
        vm.warp(NOW + 1 days);
        _pay(50 * USDC, "r4");
    }

    function test_weekly_figure_spans_seven_days() public {
        _pay(50 * USDC, "d0");
        vm.warp(NOW + 1 days);
        _pay(50 * USDC, "d1");
        vm.warp(NOW + 2 days);
        _pay(50 * USDC, "d2");
        vm.warp(NOW + 3 days);
        vm.expectRevert(abi.encodeWithSelector(VestiarionSpendingLimit.OverWeeklyLimit.selector, 150 * USDC, USDC, 150 * USDC));
        vm.prank(AGENT);
        limit.pay(VENDOR, USDC, "d3");
        // Day 0 leaves the window on day 7.
        vm.warp(NOW + 7 days);
        _pay(50 * USDC, "d7");
    }

    function test_rejects_empty_payment() public {
        vm.expectRevert(abi.encodeWithSelector(VestiarionSpendingLimit.InvalidPayment.selector));
        vm.prank(AGENT);
        limit.pay(address(0), USDC, "r1");
        vm.expectRevert(abi.encodeWithSelector(VestiarionSpendingLimit.InvalidPayment.selector));
        vm.prank(AGENT);
        limit.pay(VENDOR, 0, "r1");
    }

    function test_only_owner_sets_limits() public {
        vm.expectRevert(abi.encodeWithSelector(VestiarionSpendingLimit.NotOwner.selector));
        vm.prank(AGENT);
        limit.setLimits(1_000 * USDC, 0);
        vm.prank(TREASURY);
        limit.setLimits(5 * USDC, 0);
        eq(limit.dailyLimit(), 5 * USDC, "daily");
        eq(limit.weeklyLimit(), 0, "weekly off");
    }

    function test_rejects_invalid_limits() public {
        vm.expectRevert(abi.encodeWithSelector(VestiarionSpendingLimit.InvalidLimits.selector));
        vm.prank(TREASURY);
        limit.setLimits(0, 0);
        vm.expectRevert(abi.encodeWithSelector(VestiarionSpendingLimit.InvalidLimits.selector));
        vm.prank(TREASURY);
        limit.setLimits(100 * USDC, 50 * USDC);
    }

    function test_rejects_zero_addresses_at_setup() public {
        vm.expectRevert(abi.encodeWithSelector(VestiarionSpendingLimit.InvalidSetup.selector));
        new VestiarionSpendingLimit(address(0), TREASURY, AGENT, USDC, 0);
        vm.expectRevert(abi.encodeWithSelector(VestiarionSpendingLimit.InvalidSetup.selector));
        new VestiarionSpendingLimit(address(usdc), address(0), AGENT, USDC, 0);
        vm.expectRevert(abi.encodeWithSelector(VestiarionSpendingLimit.InvalidSetup.selector));
        new VestiarionSpendingLimit(address(usdc), TREASURY, address(0), USDC, 0);
    }

    /// F-05: revoking the treasury's approval stops every payment; it is the owner's stop switch.
    function test_F05_revoking_approval_stops_agent() public {
        vm.prank(TREASURY);
        usdc.approve(address(limit), 0);
        vm.expectRevert();
        vm.prank(AGENT);
        limit.pay(VENDOR, USDC, "r1");
    }

    /// F-03 (open): the constructor accepts the treasury as the agent, which makes the agent the owner of its figures.
    function test_F03_open_agent_may_equal_treasury() public {
        VestiarionSpendingLimit same = new VestiarionSpendingLimit(address(usdc), TREASURY, TREASURY, USDC, 0);
        check(same.agent() == same.owner(), "agent is owner");
    }

    /// F-04 (open): `pay` accepts the contract itself as the payee, and the contract cannot send tokens on.
    function test_F04_open_pay_to_contract_strands_funds() public {
        vm.prank(AGENT);
        limit.pay(address(limit), USDC, "r1");
        eq(usdc.balanceOf(address(limit)), USDC, "stranded");
        eq(limit.spentToday(), USDC, "still counted");
    }

    /// F-10: Slither's arbitrary-from is a false positive: `from` is the immutable treasury and only the agent calls.
    function test_F10_from_is_always_treasury() public {
        address other = address(0xD4);
        usdc.mint(other, 100 * USDC);
        vm.prank(other);
        usdc.approve(address(limit), type(uint256).max);
        _pay(5 * USDC, "r1");
        eq(usdc.balanceOf(other), 100 * USDC, "other untouched");
        eq(usdc.balanceOf(TREASURY), 995 * USDC, "treasury paid");
    }

    /// F-13: the day boundary is the UTC day of block.timestamp; one second over midnight is a new day.
    function test_F13_day_boundary() public {
        uint256 lastSecond = (NOW / 1 days) * 1 days + 1 days - 1;
        vm.warp(lastSecond);
        _pay(50 * USDC, "a");
        vm.warp(lastSecond + 1);
        _pay(50 * USDC, "b");
        eq(limit.spentToday(), 50 * USDC, "new day");
        eq(limit.spentThisWeek(), 100 * USDC, "week");
    }

    /// Fuzz: whatever the agent asks, a day never pays out more than the daily figure.
    function testFuzz_never_over_daily(uint96 a, uint96 b, uint96 c) public {
        uint256 paidOut;
        uint96[3] memory amounts = [a, b, c];
        for (uint256 i = 0; i < 3; i++) {
            if (amounts[i] == 0 || paidOut + amounts[i] > 50 * USDC) continue;
            _pay(amounts[i], bytes32(i + 1));
            paidOut += amounts[i];
        }
        check(usdc.balanceOf(VENDOR) <= 50 * USDC, "within daily figure");
        eq(limit.spentToday(), usdc.balanceOf(VENDOR), "counted");
    }

    // Fails on the mutants that drop an event, which Olympix's mutation run on 201191e found the suite let live.
    function test_events() public {
        vm.expectEmit(true, true, true, true, address(limit));
        emit VestiarionSpendingLimit.Paid("r1", VENDOR, USDC, NOW / 1 days);
        vm.prank(AGENT);
        limit.pay(VENDOR, USDC, "r1");
        vm.expectEmit(true, true, true, true, address(limit));
        emit VestiarionSpendingLimit.LimitsSet(2 * USDC, 0);
        vm.prank(TREASURY);
        limit.setLimits(2 * USDC, 0);
    }
}
